// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-orange; icon-glyph: key;

/**
 * Strava OAuth 2.0 Setup for Scriptable (iOS)
 *
 * Prerequisites in your Strava API Application settings (https://www.strava.com/settings/api):
 *   - Set "Authorization Callback Domain" to: open.scriptable.app
 *
 * Usage:
 *   1. Run this script directly in Scriptable.
 *   2. Enter your Strava Client ID and Client Secret when prompted.
 *   3. Authorize the app in Safari; Strava will redirect back to Scriptable.
 *   4. Tokens are exchanged and saved as JSON in Keychain under the key "strava":
 *      { client_id, client_secret, access_token, refresh_token, expires_at }
 */

const KEYCHAIN_TOKEN_KEY = "strava";
const KEYCHAIN_PENDING_KEY = "strava_oauth_pending";
const STRAVA_SCOPE = "activity:read_all";

async function showAlert(title, message) {
    const alert = new Alert();
    alert.title = title;
    alert.message = message;
    alert.addAction("OK");
    await alert.presentAlert();
}

async function startAuthorization() {
    let defaultClientId = "";
    if (Keychain.contains(KEYCHAIN_TOKEN_KEY)) {
        try {
            const existing = JSON.parse(Keychain.get(KEYCHAIN_TOKEN_KEY));
            if (existing && existing.client_id) {
                defaultClientId = String(existing.client_id);
            }
        } catch (_) {
            // Ignore malformed existing data
        }
    }

    const prompt = new Alert();
    prompt.title = "Strava OAuth Setup";
    prompt.message =
        "Enter your Strava API Client ID and Client Secret.\n\n" +
        'Make sure your Strava app\'s Authorization Callback Domain is set to "open.scriptable.app".';
    prompt.addTextField("Client ID", defaultClientId);
    prompt.addSecureTextField("Client Secret", "");
    prompt.addAction("Authorize in Safari");
    prompt.addCancelAction("Cancel");

    const selection = await prompt.presentAlert();
    if (selection === -1) {
        return;
    }

    const clientId = prompt.textFieldValue(0).trim();
    const clientSecret = prompt.textFieldValue(1).trim();

    if (!clientId || !clientSecret) {
        await showAlert(
            "Missing Credentials",
            "Both Client ID and Client Secret are required to continue."
        );
        return;
    }

    // Temporarily store credentials so the callback run can exchange the code
    Keychain.set(
        KEYCHAIN_PENDING_KEY,
        JSON.stringify({ client_id: clientId, client_secret: clientSecret })
    );

    const redirectUri =
        "https://open.scriptable.app/run?scriptName=" +
        encodeURIComponent(Script.name());

    const authUrl =
        "https://www.strava.com/oauth/authorize" +
        "?client_id=" + encodeURIComponent(clientId) +
        "&redirect_uri=" + encodeURIComponent(redirectUri) +
        "&response_type=code" +
        "&approval_prompt=auto" +
        "&scope=" + encodeURIComponent(STRAVA_SCOPE);

    Safari.open(authUrl);
}

async function exchangeCodeForTokens(code) {
    if (!Keychain.contains(KEYCHAIN_PENDING_KEY)) {
        await showAlert(
            "Missing Pending Credentials",
            "Could not find saved Client ID and Client Secret in Keychain. Please run this script directly first to enter your credentials."
        );
        return;
    }

    let pending;
    try {
        pending = JSON.parse(Keychain.get(KEYCHAIN_PENDING_KEY));
    } catch (err) {
        await showAlert(
            "Invalid Keychain Data",
            "Saved credentials could not be parsed. Please run this script directly again."
        );
        return;
    }

    const { client_id: clientId, client_secret: clientSecret } = pending;
    if (!clientId || !clientSecret) {
        await showAlert(
            "Incomplete Credentials",
            "Saved Client ID or Client Secret is missing. Please run this script directly again."
        );
        return;
    }

    const req = new Request("https://www.strava.com/oauth/token");
    req.method = "POST";
    req.headers = { "Content-Type": "application/json" };
    req.body = JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
        grant_type: "authorization_code",
    });

    const data = await req.loadJSON();
    const statusCode = req.response ? req.response.statusCode : 0;

    if (statusCode >= 400 || !data || !data.access_token) {
        const detail =
            (data && (data.message || JSON.stringify(data.errors || data))) ||
            `HTTP ${statusCode}`;
        throw new Error(`Token exchange failed: ${detail}`);
    }

    const tokenPayload = {
        client_id: clientId,
        client_secret: clientSecret,
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: data.expires_at,
    };

    Keychain.set(KEYCHAIN_TOKEN_KEY, JSON.stringify(tokenPayload));
    Keychain.remove(KEYCHAIN_PENDING_KEY);

    const expiresDate = new Date(data.expires_at * 1000).toLocaleString();
    const athleteName =
        data.athlete && (data.athlete.firstname || data.athlete.username)
            ? `${data.athlete.firstname || ""} ${data.athlete.lastname || ""}`.trim() ||
            data.athlete.username
            : null;

    const successLines = [
        athleteName ? `Connected as: ${athleteName}` : null,
        `Tokens saved to Keychain under "${KEYCHAIN_TOKEN_KEY}".`,
        `Access token expires: ${expiresDate}`,
    ].filter(Boolean);

    await showAlert("Strava Connected", successLines.join("\n"));
}

async function main() {
    try {
        const params = args.queryParameters || {};

        if (params.error) {
            await showAlert(
                "Authorization Cancelled",
                `Strava returned an error: ${params.error}`
            );
            return;
        }

        if (params.code) {
            await exchangeCodeForTokens(params.code);
        } else {
            await startAuthorization();
        }
    } catch (err) {
        await showAlert(
            "Strava OAuth Error",
            err && err.message ? err.message : String(err)
        );
    } finally {
        Script.complete();
    }
}

await main();