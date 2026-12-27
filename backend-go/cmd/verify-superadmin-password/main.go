// Command verify-superadmin-password checks an existing password locally.
// It performs no writes and is never registered with the HTTP server.
package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/term"

	"quranic-academy/config"
	"quranic-academy/models"
)

const adminEmail = "admin@quranicacademy.so"

func run() int {
	if len(os.Args) != 1 || !term.IsTerminal(int(os.Stdin.Fd())) {
		fmt.Fprintln(os.Stderr, "An interactive terminal is required.")
		return 2
	}
	cfg := config.Load()
	if cfg.DBDriver != "postgres" || cfg.DatabaseURL == "" {
		fmt.Fprintln(os.Stderr, "PostgreSQL configuration is required.")
		return 2
	}
	db, err := sql.Open("pgx", cfg.DatabaseURL)
	if err != nil {
		fmt.Fprintln(os.Stderr, "Unable to open the database connection.")
		return 2
	}
	defer db.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	tx, err := db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
	if err != nil {
		cancel()
		fmt.Fprintln(os.Stderr, "Unable to open a read-only transaction.")
		return 2
	}
	var hash []byte
	err = tx.QueryRowContext(ctx, `
		SELECT u.password_hash
		FROM users u JOIN roles r ON r.id = u.role_id
		WHERE u.email = $1 AND r.name = $2
	`, adminEmail, models.RolePlatformSuperAdmin).Scan(&hash)
	_ = tx.Rollback()
	cancel()
	defer clear(hash)
	if err != nil {
		fmt.Fprintln(os.Stderr, "Unable to retrieve the existing SuperAdmin.")
		return 2
	}

	fmt.Fprint(os.Stderr, "Existing SuperAdmin password: ")
	password, err := term.ReadPassword(int(os.Stdin.Fd()))
	fmt.Fprintln(os.Stderr)
	defer clear(password)
	if err != nil {
		fmt.Fprintln(os.Stderr, "Unable to read the password securely.")
		return 2
	}
	err = bcrypt.CompareHashAndPassword(hash, password)
	switch {
	case err == nil:
		fmt.Println("Password matches.")
		return 0
	case errors.Is(err, bcrypt.ErrMismatchedHashAndPassword):
		fmt.Println("Password does not match.")
		return 1
	default:
		fmt.Fprintln(os.Stderr, "Unable to verify the stored bcrypt hash.")
		return 2
	}
}

func main() {
	os.Exit(run())
}
