package relay

import (
	"bytes"
	"io"
	"net/http"
	"strings"

	"github.com/bestruirui/octopus/internal/model"
)

func sensitiveRequestField(name string) bool {
	name = strings.ToLower(strings.ReplaceAll(name, "-", "_"))
	return strings.Contains(name, "authorization") || strings.Contains(name, "api_key") ||
		strings.Contains(name, "apikey") || strings.Contains(name, "token") ||
		strings.Contains(name, "secret") || strings.Contains(name, "password") ||
		name == "key" || name == "cookie" || name == "set_cookie"
}

func snapshotUpstreamRequest(req *http.Request) (*model.UpstreamRequest, error) {
	var body []byte
	if req.Body != nil {
		original := req.Body
		var err error
		body, err = io.ReadAll(original)
		// Preserve the payload and original Close behavior, even after a read error.
		req.Body = &snapshotBody{Reader: io.MultiReader(bytes.NewReader(body), original), Closer: original}
		if err != nil {
			return nil, err
		}
		req.Body = &snapshotBody{Reader: bytes.NewReader(body), Closer: original}
	}
	headers := req.Header.Clone()
	for key := range headers {
		if sensitiveRequestField(key) {
			headers[key] = []string{"[REDACTED]"}
		}
	}
	url := *req.URL
	if url.User != nil {
		url.User = nil
	}
	query := url.Query()
	redactedQuery := false
	for key := range query {
		if sensitiveRequestField(key) {
			query.Set(key, "[REDACTED]")
			redactedQuery = true
		}
	}
	if redactedQuery {
		url.RawQuery = query.Encode()
	}
	return &model.UpstreamRequest{
		Method: req.Method, URL: url.String(), Headers: headers, Body: string(body),
	}, nil
}

type snapshotBody struct {
	io.Reader
	io.Closer
}
