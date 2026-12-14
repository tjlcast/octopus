package relay

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/bestruirui/octopus/internal/model"
)

func TestSendRequestCapturesOverriddenPayloadWithoutChangingWireRequest(t *testing.T) {
	type receivedRequest struct {
		body, authorization, key string
	}
	received := make(chan receivedRequest, 1)
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		received <- receivedRequest{string(body), r.Header.Get("Authorization"), r.URL.Query().Get("key")}
		w.WriteHeader(http.StatusOK)
	}))
	defer upstream.Close()

	override := `{"thinking":{"type":"disabled"},"tool_choice":"none"}`
	ra := &relayAttempt{channel: &model.Channel{ParamOverride: &override}}
	req, err := http.NewRequest(http.MethodPost, upstream.URL+"/v1/messages?key=url-secret&version=1", strings.NewReader(`{"model":"test","messages":[]}`))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer header-secret")
	req.Header.Set("X-Api-Key", "another-secret")
	req.Header.Set("Content-Type", "application/json")
	if err := ra.applyParamOverride(req); err != nil {
		t.Fatal(err)
	}
	response, err := ra.sendRequest(req)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	actual := <-received
	snapshot := ra.upstreamRequest
	if snapshot == nil || snapshot.Body != actual.body {
		t.Fatalf("snapshot does not match wire body: %#v, received %s", snapshot, actual.body)
	}
	var payload map[string]any
	if err := json.Unmarshal([]byte(snapshot.Body), &payload); err != nil {
		t.Fatal(err)
	}
	if payload["tool_choice"] != "none" || payload["thinking"].(map[string]any)["type"] != "disabled" {
		t.Fatalf("missing overrides: %s", snapshot.Body)
	}
	encoded, _ := json.Marshal(snapshot)
	for _, secret := range []string{"header-secret", "url-secret", "another-secret"} {
		if strings.Contains(string(encoded), secret) {
			t.Fatalf("credential leaked in snapshot: %s", secret)
		}
	}
	if actual.authorization != "Bearer header-secret" || actual.key != "url-secret" || req.Header.Get("X-Api-Key") != "another-secret" {
		t.Fatal("snapshot changed live credentials")
	}
	if snapshot.Method != http.MethodPost || snapshot.Headers["Content-Type"][0] != "application/json" || !strings.Contains(snapshot.URL, "version=1") {
		t.Fatalf("missing request metadata: %#v", snapshot)
	}
}

func TestSnapshotPreservesRawBodyAndURL(t *testing.T) {
	body := "{\n  \"tool_choice\": \"none\"\n}\n"
	req, _ := http.NewRequest(http.MethodPost, "https://example.com/v1/messages?z=2&a=%20", strings.NewReader(body))
	snapshot, err := snapshotUpstreamRequest(req)
	if err != nil {
		t.Fatal(err)
	}
	remaining, _ := io.ReadAll(req.Body)
	if snapshot.Body != body || string(remaining) != body || snapshot.URL != req.URL.String() {
		t.Fatalf("snapshot changed the original request: %#v", snapshot)
	}
}
