package handlers

import "sync"

const maxConsecutiveLoginFailures = 6

// loginAttemptTracker keeps password-login failures in process memory only.
// Its contents are intentionally discarded when the service restarts.
type loginAttemptTracker struct {
	mu       sync.Mutex
	failures map[string]int
}

func newLoginAttemptTracker() *loginAttemptTracker {
	return &loginAttemptTracker{failures: make(map[string]int)}
}

func (t *loginAttemptTracker) isLocked(username string) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.failures[username] >= maxConsecutiveLoginFailures
}

func (t *loginAttemptTracker) failureCount(username string) int {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.failures[username]
}

// recordFailure records one failed password verification and reports whether
// the account is locked after this failure.
func (t *loginAttemptTracker) recordFailure(username string) bool {
	t.mu.Lock()
	defer t.mu.Unlock()

	t.failures[username]++
	return t.failures[username] >= maxConsecutiveLoginFailures
}

func (t *loginAttemptTracker) clear(username string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	delete(t.failures, username)
}
