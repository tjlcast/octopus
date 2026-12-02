package handlers

import (
	"sort"
	"sync"
)

const maxConsecutiveLoginFailures = 6

// loginAttemptTracker keeps password-login failures in process memory only.
// Its contents are intentionally discarded when the service restarts.
type loginAttemptTracker struct {
	mu       sync.Mutex
	failures map[string]int
}

type loginAttemptStat struct {
	Username       string `json:"username"`
	FailedAttempts int    `json:"failed_attempts"`
	MaxFailures    int    `json:"max_failures"`
	Locked         bool   `json:"locked"`
}

func newLoginAttemptTracker() *loginAttemptTracker {
	return &loginAttemptTracker{failures: make(map[string]int)}
}

func (t *loginAttemptTracker) isLocked(username string) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.failures[username] >= maxConsecutiveLoginFailures
}

func (t *loginAttemptTracker) stats() []loginAttemptStat {
	t.mu.Lock()
	defer t.mu.Unlock()

	stats := make([]loginAttemptStat, 0, len(t.failures))
	for username, failures := range t.failures {
		stats = append(stats, loginAttemptStat{
			Username:       username,
			FailedAttempts: failures,
			MaxFailures:    maxConsecutiveLoginFailures,
			Locked:         failures >= maxConsecutiveLoginFailures,
		})
	}
	sort.Slice(stats, func(i, j int) bool {
		return stats[i].Username < stats[j].Username
	})
	return stats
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
