package handlers

import "testing"

func TestLoginAttemptTrackerLocksAfterSixFailures(t *testing.T) {
	tracker := newLoginAttemptTracker()

	for i := 1; i <= maxConsecutiveLoginFailures; i++ {
		locked := tracker.recordFailure("admin")
		if locked != (i == maxConsecutiveLoginFailures) {
			t.Fatalf("failure %d: locked = %v", i, locked)
		}
	}
	if !tracker.isLocked("admin") {
		t.Fatal("account should be locked after six failures")
	}
}

func TestLoginAttemptTrackerClearAndIsolation(t *testing.T) {
	tracker := newLoginAttemptTracker()
	for range 5 {
		tracker.recordFailure("admin")
	}
	tracker.clear("admin")
	if tracker.isLocked("admin") {
		t.Fatal("successful login should clear failures")
	}

	for range maxConsecutiveLoginFailures {
		tracker.recordFailure("other-user")
	}
	if tracker.isLocked("admin") {
		t.Fatal("one username must not lock another")
	}

	stats := tracker.stats()
	if len(stats) != 1 || stats[0].Username != "other-user" || !stats[0].Locked {
		t.Fatalf("unexpected statistics: %#v", stats)
	}
}
