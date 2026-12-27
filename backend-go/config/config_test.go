package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestBackendEnvPath(t *testing.T) {
	root := t.TempDir()
	backend := filepath.Join(root, "backend-go")
	nested := filepath.Join(backend, "cmd", "server")
	if err := os.MkdirAll(nested, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(backend, "go.mod"), []byte("module quranic-academy\n"), 0644); err != nil {
		t.Fatal(err)
	}
	for _, cwd := range []string{root, backend, nested} {
		if got, want := backendEnvPath(cwd), filepath.Join(backend, ".env"); got != want {
			t.Errorf("backendEnvPath(%q) = %q, want %q", cwd, got, want)
		}
	}
	if got := backendEnvPath(t.TempDir()); got != "" {
		t.Errorf("unexpected environment path outside module: %q", got)
	}
}
