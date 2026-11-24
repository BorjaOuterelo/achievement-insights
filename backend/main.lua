-- achievement insights backend, fetches from steamhunters

local logger = require("logger")
local millennium = require("millennium")
local http = require("http")

local CACHE_TTL = 6 * 3600
local ERROR_BODY = '{"error":true}'

local HEADERS = {
    ["Accept"] = "application/json",
    ["X-Requested-With"] = "Steam",
    ["User-Agent"] = "Achievement-Insights/0.0.1",
}

local cache = {}

local function cached(key)
    local entry = cache[key]
    if entry and os.time() - entry.timestamp < CACHE_TTL then
        return entry.body
    end
end

local function store(key, body)
    cache[key] = { body = body, timestamp = os.time() }
    return body
end

local function valid_app_id(appId)
    appId = tostring(appId)
    if appId:match("^%d+$") then return appId end
    logger:error("bad appId: " .. appId)
end

local function fetch(key, url)
    local hit = cached(key)
    if hit then return hit end

    local ok, response = pcall(http.get, url, { timeout = 15, headers = HEADERS })
    if not ok or not response then
        logger:error("request failed for " .. url .. ": " .. tostring(response))
        return ERROR_BODY
    end

    if response.status == 200 then
        return store(key, response.body)
    end

    logger:error("steamhunters " .. tostring(response.status) .. " " .. url)
    return ERROR_BODY
end

function insights_get_app(appId)
    appId = valid_app_id(appId)
    if not appId then return ERROR_BODY end
    return fetch("app:" .. appId, "https://steamhunters.com/api/apps/" .. appId)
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
