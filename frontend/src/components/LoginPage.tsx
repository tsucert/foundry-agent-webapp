import { useState, type FormEvent } from "react";
import { useMsal } from "@azure/msal-react";
import { InteractionStatus } from "@azure/msal-browser";
import { loginRequest } from "../config/authConfig";
import { LOGO_PATH, PRODUCT_NAME } from "../config/branding";
import styles from "./LoginPage.module.css";

function loginButtonLabel(inProgress: InteractionStatus, isDisabled: boolean): string {
  if (inProgress === InteractionStatus.HandleRedirect) return "Completing sign-in…";
  if (isDisabled) return "Signing in…";
  return "Login";
}

export function LoginPage() {
  const { instance, inProgress } = useMsal();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || inProgress !== InteractionStatus.None) return;
    setError(null);
    instance.loginRedirect({ ...loginRequest, loginHint: trimmed }).catch((err) => {
      console.error("Login failed", err);
      setError("Sign-in could not be started. Try again.");
    });
  };

  const isDisabled = inProgress !== InteractionStatus.None;
  const buttonText = loginButtonLabel(inProgress, isDisabled);

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginCard}>
        <div className={styles.loginHeader}>
          <h2>{PRODUCT_NAME}</h2>
          <img src={LOGO_PATH} className={styles.loginLogo} alt="" />
        </div>
        <form onSubmit={handleLogin}>
          <div className={styles.formGroup}>
            <label htmlFor="login-email">Email:</label>
            <input
              id="login-email"
              type="email"
              className={styles.loginInput}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your work email"
              required
              disabled={isDisabled}
              autoComplete="email"
            />
          </div>
          <button type="submit" className={styles.loginButton} disabled={isDisabled}>
            {buttonText}
          </button>
          {error && <p className={styles.loginError}>{error}</p>}
        </form>
      </div>
    </div>
  );
}
