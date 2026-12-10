
const ZOHO_ACCOUNTS = "https://accounts.zoho.com";
const ZOHO_CALENDAR = "https://calendar.zoho.com/api/v1";

const SCOPES = [
  "ZohoCalendar.calendar.READ",
  "ZohoCalendar.event.READ",
  "ZohoCalendar.event.CREATE"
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

function allowedOrigin(origin, env, request) {
  const configuredOrigins = (env.CORS_ORIGINS || "")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);

  if (configuredOrigins.includes(origin)) {
    return true;
  }

  try {
    const url = new URL(origin);
    const workerUrl = new URL(request.url);
    const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"];
    return url.protocol === "http:" &&
      workerUrl.protocol === "http:" &&
      loopbackHosts.includes(url.hostname) &&
      loopbackHosts.includes(workerUrl.hostname);
  } catch {
    return false;
  }
}

function withCors(response, request, env) {
  const origin = request.headers.get("Origin");

  if (!origin || !allowedOrigin(origin, env, request)) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  headers.append("Vary", "Origin");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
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

async function zohoRequest(path, accessToken, options = {}) {
  const response = await fetch(`${ZOHO_CALENDAR}${path}`, {
    method: options.method || "GET",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Accept": "application/json"
    },
    body: options.body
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
  const url = new URL(request.url);
  const returnTo = url.searchParams.get("returnTo");

  if (returnTo) {
    let returnOrigin;

    try {
      returnOrigin = new URL(returnTo).origin;
    } catch {
      return json({
        success: false,
        message: "Invalid return URL"
      }, 400);
    }

    if (!allowedOrigin(returnOrigin, env, request)) {
      return json({
        success: false,
        message: "The return URL origin is not allowed"
      }, 400);
    }
  }

  const stateCookie = encodeURIComponent(JSON.stringify({
    state,
    returnTo
  }));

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
        `${STATE_COOKIE}=${stateCookie}; ${cookieOptions(request, 600)}`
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
  let savedState;

  try {
    savedState = JSON.parse(getCookie(request, STATE_COOKIE) || "null");
  } catch {
    savedState = null;
  }

  if (!code) {
    return json({
      success: false,
      message: "Authorization code is missing"
    }, 400);
  }

  if (!returnedState ||
      !savedState ||
      returnedState !== savedState.state) {
    return json({
      success: false,
      message: "Invalid OAuth state. Please try again."
    }, 403);
  }

  if (savedState.returnTo) {
    let returnOrigin;

    try {
      returnOrigin = new URL(savedState.returnTo).origin;
    } catch {
      return json({
        success: false,
        message: "Invalid OAuth return URL"
      }, 400);
    }

    if (!allowedOrigin(returnOrigin, env, request)) {
      return json({
        success: false,
        message: "The OAuth return URL origin is not allowed"
      }, 400);
    }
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

    if (savedState.returnTo) {
      const returnURL = new URL(savedState.returnTo);
      returnURL.searchParams.set("zoho", "connected");
      headers.set("Location", returnURL.toString());

      return new Response(null, {
        status: 303,
        headers
      });
    }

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

async function handleCalendarRequest(request, env, path, options = {}) {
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

    return await zohoRequest(path, accessToken, options);

  } catch (error) {
    return json({
      success: false,
      message: "Zoho authentication failed",
      error: error.message
    }, 401);
  }
}

async function handleRequest(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (request.method === "OPTIONS") {
        const origin = request.headers.get("Origin");
        if (origin && !allowedOrigin(origin, env, request)) {
          return json({
            success: false,
            message: "Origin is not allowed"
          }, 403);
        }
        return new Response(null, { status: 204 });
      }

      if (request.method !== "GET" &&
          !(request.method === "POST" && path === "/api/calendar/events")) {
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
        if (request.method === "POST") {
          let body;

          try {
            body = await request.json();
          } catch {
            return json({
              success: false,
              message: "Request body must be valid JSON"
            }, 400);
          }

          if (!body || typeof body !== "object") {
            return json({
              success: false,
              message: "Request body must be a JSON object"
            }, 400);
          }

          if (typeof body.calendarUid !== "string" ||
              !body.calendarUid.trim() ||
              typeof body.title !== "string" ||
              !body.title.trim() ||
              typeof body.start !== "string" ||
              typeof body.timezone !== "string" ||
              !body.timezone.trim()) {
            return json({
              success: false,
              message: "calendarUid, title, start, and timezone are required"
            }, 400);
          }

          const startDate = new Date(body.start);
          if (Number.isNaN(startDate.getTime())) {
            return json({
              success: false,
              message: "The event start time is invalid"
            }, 400);
          }

          const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
          const toZohoDateTime = date =>
            date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
          const eventData = {
            title: body.title.trim().slice(0, 80),
            dateandtime: {
              start: toZohoDateTime(startDate),
              end: toZohoDateTime(endDate),
              timezone: body.timezone.trim()
            },
            isallday: false
          };
          const query = new URLSearchParams({
            eventdata: JSON.stringify(eventData)
          });
          const apiPath =
            `/calendars/${encodeURIComponent(body.calendarUid)}/events?${query}`;

          return await handleCalendarRequest(request, env, apiPath, {
            method: "POST"
          });
        }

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
        const refreshToken = getCookie(request, COOKIE_NAME);

        if (!refreshToken) {
          return json({
            success: true,
            connected: false
          });
        }

        try {
          await refreshAccessToken(refreshToken, env);
          return json({
            success: true,
            connected: true
          });
        } catch (error) {
          return json({
            success: false,
            connected: false,
            message: "Zoho session could not be refreshed. Please reconnect.",
            error: error.message
          }, 502);
        }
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

export default {
  async fetch(request, env) {
    return withCors(
      await handleRequest(request, env),
      request,
      env
    );
  }
};
