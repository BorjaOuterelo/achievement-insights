--[[
  Achievement Insights backend.
  Talks to SteamHunters and keeps a small in-memory cache; the frontend
  caches for a week on top of this.
]]

local logger = require("logger")
local millennium = require("millennium")
local http = require("http")

local CACHE_TTL_SECONDS = 6 * 3600
local ERROR_BODY = '{"error":true}'
local NOT_FOUND_BODY = '{"notFound":true}'

-- On 429/5xx we stop everything until blocked_until. Backoff doubles each time (1m..30m).
local MIN_BACKOFF, MAX_BACKOFF = 60, 1800
local blocked_until = 0
local backoff = MIN_BACKOFF

local function limited_body()
    return string.format('{"rateLimited":true,"retryIn":%d}', math.max(1, blocked_until - os.time()))
end

local function header(response, name)
    if type(response.headers) ~= "table" then
        return nil
    end
    for k, v in pairs(response.headers) do
        if type(k) == "string" and k:lower() == name then
            return v
        end
    end
    return nil
end

local HEADERS = {
    ["Accept"] = "application/json",
    ["X-Requested-With"] = "Steam",
    ["User-Agent"] = "Achievement-Insights-Millennium-Plugin/0.1.3",
}

local cache = {}

local function cached(key)
    local entry = cache[key]
    if entry and os.time() - entry.timestamp < CACHE_TTL_SECONDS then
        return entry.body
    end
end

local function store(key, body)
    cache[key] = { body = body, timestamp = os.time() }
    return body
end

local function valid_app_id(appId)
    appId = tostring(appId)
    if appId:match("^%d+$") then
        return appId
    end
    logger:error("bad appId: " .. appId)
end

local function fetch(key, url)
    local hit = cached(key)
    if hit then
        return hit
    end

    if os.time() < blocked_until then
        return limited_body()
    end

    local ok, response = pcall(http.get, url, { timeout = 15, headers = HEADERS })
    if not ok or not response then
        logger:error("request failed for " .. url .. ": " .. tostring(response))
        return ERROR_BODY
    end

    if response.status == 200 then
        backoff = MIN_BACKOFF
        return store(key, response.body)
    end
    if response.status == 404 then
        return store(key, NOT_FOUND_BODY)
    end
    if response.status == 429 or (tonumber(response.status) or 0) >= 500 then
        local wait = math.max(backoff, tonumber(header(response, "retry-after")) or 0)
        blocked_until = os.time() + wait
        backoff = math.min(backoff * 2, MAX_BACKOFF)
        logger:error("steamhunters " .. tostring(response.status) .. ", backing off " .. wait .. "s")
        return limited_body()
    end

    logger:error("steamhunters " .. tostring(response.status) .. " " .. url)
    return ERROR_BODY
end

function insights_get_app(appId)
    appId = valid_app_id(appId)
    if not appId then
        return ERROR_BODY
    end
    return fetch("app:" .. appId, "https://steamhunters.com/api/apps/" .. appId)
end

function insights_get_achievements(appId)
    appId = valid_app_id(appId)
    if not appId then
        return ERROR_BODY
    end
    return fetch("ach:" .. appId, "https://steamhunters.com/api/apps/" .. appId .. "/achievements")
end

-- Webkit can't see the client's localStorage, so the client pushes settings here.
local web_settings = "{}"

function insights_set_settings(settings)
    settings = tostring(settings or "")
    if #settings > 0 and #settings < 4096 and settings:sub(1, 1) == "{" then
        web_settings = settings
    end
    return "ok"
end

function insights_get_settings()
    return web_settings
end

function insights_clear_cache()
    cache = {}
    return "ok"
end

local function on_load()
    logger:info("loaded")
    millennium.ready()
end

return {
    on_load = on_load,
    on_unload = function() end,
    on_frontend_loaded = function() end,
}
