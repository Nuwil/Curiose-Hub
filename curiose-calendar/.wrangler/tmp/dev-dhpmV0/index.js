var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
var ZOHO_ACCOUNTS = "https://accounts.zoho.com";
var ZOHO_CALENDAR = "https://calendar.zoho.com/api/v1";
var SCOPES = [
  "ZohoCalendar.calendar.READ",
  "ZohoCalendar.event.READ"
].join(",");
var COOKIE_NAME = "curiose_zoho_refresh";
var STATE_COOKIE = "curiose_zoho_state";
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
__name(json, "json");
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
__name(getCookie, "getCookie");
function cookieOptions(request, maxAge) {
  const url = new URL(request.url);
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
__name(cookieOptions, "cookieOptions");
function randomState() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(randomState, "randomState");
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
__name(exchangeCode, "exchangeCode");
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
__name(refreshAccessToken, "refreshAccessToken");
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
__name(zohoRequest, "zohoRequest");
async function handleAuthorization(request, env) {
  if (!env.ZOHO_CLIENT_ID || !env.ZOHO_CLIENT_SECRET || !env.ZOHO_REDIRECT_URI) {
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
      "Set-Cookie": `${STATE_COOKIE}=${state}; ${cookieOptions(request, 600)}`
    }
  });
}
__name(handleAuthorization, "handleAuthorization");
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
  if (!returnedState || !savedState || returnedState !== savedState) {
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
      `${COOKIE_NAME}=${encodeURIComponent(tokens.refresh_token)}; ${cookieOptions(request, 31536e3)}`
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
  } catch (error2) {
    return json({
      success: false,
      message: "Zoho token exchange failed",
      error: error2.message
    }, 500);
  }
}
__name(handleCallback, "handleCallback");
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
__name(handleCalendarRequest, "handleCalendarRequest");
var src_default = {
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
        const apiPath = `/calendars/${encodeURIComponent(calendarUid)}/events?${query}`;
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

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-0sbNTQ/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-0sbNTQ/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
