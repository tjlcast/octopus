package balancer

import (
	"encoding/json"
	"testing"

	"github.com/bestruirui/octopus/internal/model"
)

func TestAttemptSnapshotsRemainSeparateAcrossRetries(t *testing.T) {
	iter := NewIterator(model.Group{
		Mode: model.GroupModeFailover,
		Items: []model.GroupItem{
			{ChannelID: 1, ModelName: "first", Priority: 1},
			{ChannelID: 2, ModelName: "second", Priority: 2},
			{ChannelID: 3, ModelName: "skipped", Priority: 3},
		},
	}, 0, "requested")
	for iter.Next() {
		item := iter.Item()
		if item.ChannelID == 3 {
			iter.Skip(item.ChannelID, 0, "skipped", "disabled")
			continue
		}
		span := iter.StartAttempt(item.ChannelID, 0, item.ModelName)
		span.SetUpstreamRequest(&model.UpstreamRequest{Body: item.ModelName})
		status := model.AttemptFailed
		if item.ChannelID == 2 {
			status = model.AttemptSuccess
		}
		span.End(status, 200, "")
	}
	// Attempts are persisted as JSON in RelayLog; verify snapshots survive that round trip.
	encoded, err := json.Marshal(iter.Attempts())
	if err != nil {
		t.Fatal(err)
	}
	var attempts []model.ChannelAttempt
	if err := json.Unmarshal(encoded, &attempts); err != nil {
		t.Fatal(err)
	}
	if len(attempts) != 3 {
		t.Fatalf("want three attempts, got %d", len(attempts))
	}
	for _, attempt := range attempts {
		if attempt.Status == model.AttemptSkipped {
			if attempt.UpstreamRequest != nil {
				t.Fatal("skipped attempt has a request snapshot")
			}
			continue
		}
		if attempt.UpstreamRequest == nil || attempt.UpstreamRequest.Body != attempt.ModelName {
			t.Fatalf("snapshot associated with wrong retry: %#v", attempt)
		}
	}
}
