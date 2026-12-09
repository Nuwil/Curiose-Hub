
const ZOHO_ACCOUNTS = "https://accounts.zoho.com";
const ZOHO_CALENDAR = "https://calendar.zoho.com/api/v1";

const SCOPES = [
  "ZohoCalendar.calendar.READ",
  "ZohoCalendar.event.READ"
].join(",");

const COOKIE_NAME = "curiose_zoho_refresh";
const STATE_COOKIE = "curiose_zoho_state";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function getCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";

  for (const item of cookies.split(";")) {
    const index = item.indexOf("=");

    if (index === -1) continue;

    const key = item.slice(0, index).trim();
    const value = item.slice(index + 1).trim();

    if (key === name) {
      return decodeURIComponent(value);
    }
  }

  return null;
}

function cookieOptions(request, maxAge) {
  const url = new URL(request.url);
  const secure = url.protocol === "https:" ? "; Secure" : "";

  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function randomState() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));

  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function exchangeCode(code, env) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: env.ZOHO_CLIENT_ID,
    client_secret: env.ZOHO_CLIENT_SECRET,
    redirect_uri: env.ZOHO_REDIRECT_URI,
    code
  });

  const response = await fetch(
    `${ZOHO_ACCOUNTS}/oauth/v2/token`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body
    }
  );

  const result = await response.json();

  if (!response.ok || result.error) {
    throw new Error(
      result.error || "Zoho authorization code exchange failed"
    );
  }

  return result;
}

async function refreshAccessToken(refreshToken, env) {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: env.ZOHO_CLIENT_ID,
    client_secret: env.ZOHO_CLIENT_SECRET,
    refresh_token: refreshToken
  });

  const response = await fetch(
    `${ZOHO_ACCOUNTS}/oauth/v2/token`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body
    }
  );

  const result = await response.json();

  if (!response.ok || result.error || !result.access_token) {
    throw new Error(
      result.error || "Unable to refresh Zoho access token"
    );
  }

  return result.access_token;
}

async function zohoRequest(path, accessToken) {
  const response = await fetch(`${ZOHO_CALENDAR}${path}`, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Accept": "application/json"
    }
  });

  const text = await response.text();

  let result;

  try {
    result = JSON.parse(text);
  } catch {
    result = { raw_response: text };
  }

  if (!response.ok) {
    return json({
      success: false,
      message: "Zoho Calendar API request failed",
      zoho_status: response.status,
      details: result
    }, response.status);
  }

  return json({
    success: true,
    data: result
  });
}

async function handleAuthorization(request, env) {
  if (!env.ZOHO_CLIENT_ID ||
      !env.ZOHO_CLIENT_SECRET ||
      !env.ZOHO_REDIRECT_URI) {
    return json({
      success: false,
      message: "Missing Zoho environment variables"
    }, 500);
  }

  const state = randomState();

  const authorizationURL = new URL(
    `${ZOHO_ACCOUNTS}/oauth/v2/auth`
  );

  authorizationURL.searchParams.set("client_id", env.ZOHO_CLIENT_ID);
  authorizationURL.searchParams.set("response_type", "code");
  authorizationURL.searchParams.set("redirect_uri", env.ZOHO_REDIRECT_URI);
  authorizationURL.searchParams.set("scope", SCOPES);
  authorizationURL.searchParams.set("access_type", "offline");
  authorizationURL.searchParams.set("prompt", "consent");
  authorizationURL.searchParams.set("state", state);

  return new Response(null, {
    status: 302,
    headers: {
      "Location": authorizationURL.toString(),
      "Cache-Control": "no-store",
      "Set-Cookie":
        `${STATE_COOKIE}=${state}; ${cookieOptions(request, 600)}`
    }
  });
}

async function handleCallback(request, env) {
  const url = new URL(request.url);

  const error = url.searchParams.get("error");

  if (error) {
    return json({
      success: false,
      message: "Zoho authorization was not completed",
      error
    }, 400);
  }

  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const savedState = getCookie(request, STATE_COOKIE);

  if (!code) {
    return json({
      success: false,
      message: "Authorization code is missing"
    }, 400);
  }

  if (!returnedState ||
      !savedState ||
      returnedState !== savedState) {
    return json({
      success: false,
      message: "Invalid OAuth state. Please try again."
    }, 403);
  }

  try {
    const tokens = await exchangeCode(code, env);

    if (!tokens.refresh_token) {
      return json({
        success: false,
        message: "Zoho did not return a refresh token. Reauthorize with offline access."
      }, 400);
    }

    const headers = new Headers({
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    });

    headers.append(
      "Set-Cookie",
      `${COOKIE_NAME}=${encodeURIComponent(tokens.refresh_token)}; ${cookieOptions(request, 31536000)}`
    );

    headers.append(
      "Set-Cookie",
      `${STATE_COOKIE}=; ${cookieOptions(request, 0)}`
    );

    return new Response(
      `<!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>CURIOSE Calendar Connected</title>
      </head>
      <body style="font-family:Arial,sans-serif;padding:40px;background:#f8f8f4;color:#222">
        <h2>Zoho Calendar Connected</h2>
        <p>Your Zoho account has been authorized successfully.</p>
        <p>You can now retrieve your calendar list.</p>
        <a href="/api/calendar/list">View My Calendars</a>
      </body>
      </html>`,
      { status: 200, headers }
    );

  } catch (error) {
    return json({
      success: false,
      message: "Zoho token exchange failed",
      error: error.message
    }, 500);
  }
}

async function handleCalendarRequest(request, env, path) {
  const refreshToken = getCookie(request, COOKIE_NAME);

  if (!refreshToken) {
    return json({
      success: false,
      message: "Zoho account not connected. Visit /auth/zoho first."
    }, 401);
  }

  try {
    const accessToken = await refreshAccessToken(
      refreshToken,
      env
    );

    return await zohoRequest(path, accessToken);

  } catch (error) {
    return json({
      success: false,
      message: "Zoho authentication failed",
      error: error.message
    }, 401);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204 });
      }

      if (request.method !== "GET") {
        return json({
          success: false,
          message: "Method not allowed"
        }, 405);
      }

      if (path === "/") {
        return json({
          success: true,
          service: "CURIOSE Calendar API",
          status: "running",
          integration: "Zoho Calendar",
          environment: "local"
        });
      }

      if (path === "/auth/zoho") {
        return await handleAuthorization(request, env);
      }

      if (path === "/auth/callback") {
        return await handleCallback(request, env);
      }

      if (path === "/api/calendar/list") {
        return await handleCalendarRequest(
          request,
          env,
          "/calendars?category=own"
        );
      }

      if (path === "/api/calendar/events") {
        const calendarUid = url.searchParams.get("calendarUid");
        const start = url.searchParams.get("start");
        const end = url.searchParams.get("end");

        if (!calendarUid || !start || !end) {
          return json({
            success: false,
            message: "calendarUid, start, and end are required"
          }, 400);
        }

        const range = { start, end };

        const query = new URLSearchParams({
          range: JSON.stringify(range)
        });

        const apiPath =
          `/calendars/${encodeURIComponent(calendarUid)}/events?${query}`;

        return await handleCalendarRequest(
          request,
          env,
          apiPath
        );
      }

      if (path === "/auth/status") {
        const connected = Boolean(
          getCookie(request, COOKIE_NAME)
        );

        return json({
          success: true,
          connected
        });
      }

      if (path === "/auth/logout") {
        const headers = new Headers({
          "Content-Type": "application/json",
          "Cache-Control": "no-store"
        });

        headers.append(
          "Set-Cookie",
          `${COOKIE_NAME}=; ${cookieOptions(request, 0)}`
        );

        return json({
          success: true,
          message: "Local Zoho session disconnected"
        }, 200, headers);
      }

      return json({
        success: false,
        message: "Endpoint not found",
        requested_path: path
      }, 404);

    } catch (error) {
      return json({
        success: false,
        message: "Internal Calendar API error",
        error: error.message
      }, 500);
    }
  }
};