-- Tests for backend/main.lua. Run from the repo root: lua tests/backend_test.lua
-- Replaces Millennium's modules and the clock, so no network or Steam is needed.

local now = 1000000
os.time = function() -- luacheck: ignore 122
    return now
end

local requests, replies = {}, {}
package.preload["http"] = function()
    return {
        get = function(url)
            table.insert(requests, url)
            local reply = table.remove(replies, 1)
            if reply == "throw" then
                error("connection refused")
            end
            return reply
        end,
    }
end
package.preload["logger"] = function()
    return { info = function() end, error = function() end }
end
package.preload["millennium"] = function()
    return { ready = function() end }
end

local plugin = dofile("backend/main.lua")

local passed, failed = 0, 0
local function test(name, fn)
    requests, replies = {}, {}
    insights_clear_cache()
    local ok, err = pcall(fn)
    if ok then
        passed = passed + 1
    else
        failed = failed + 1
        print("FAIL " .. name .. "\n  " .. tostring(err))
    end
end
local function eq(actual, expected, what)
    if actual ~= expected then
        error(string.format("%s: expected %s, got %s", what or "value", tostring(expected), tostring(actual)), 2)
    end
end
local function reply(status, body, headers)
    table.insert(replies, { status = status, body = body or "", headers = headers or {} })
end
-- waits out any rate-limit block left by the test before
local function unblock()
    now = now + 3600
    reply(200, "{}")
    insights_get_app("1")
    requests = {}
end

test("the plugin table has the hooks Millennium calls", function()
    eq(type(plugin.on_load), "function", "on_load")
    eq(type(plugin.on_unload), "function", "on_unload")
    eq(type(plugin.on_frontend_loaded), "function", "on_frontend_loaded")
end)

test("rejects app ids that are not numbers", function()
    eq(insights_get_app("400; rm -rf"), '{"error":true}', "body")
    eq(insights_get_achievements("../x"), '{"error":true}', "body")
    eq(#requests, 0, "requests")
end)

test("fetches the right URLs", function()
    unblock()
    reply(200, '{"name":"Portal"}')
    reply(200, "[]")
    eq(insights_get_app("400"), '{"name":"Portal"}', "app")
    eq(insights_get_achievements(400), "[]", "achievements")
    eq(requests[1], "https://steamhunters.com/api/apps/400", "app url")
    eq(requests[2], "https://steamhunters.com/api/apps/400/achievements", "achievements url")
end)

test("caches a game for 6 hours", function()
    unblock()
    reply(200, '{"name":"A"}')
    insights_get_app("10")
    now = now + 6 * 3600 - 1
    eq(insights_get_app("10"), '{"name":"A"}', "cached body")
    eq(#requests, 1, "requests while cached")
    now = now + 1
    reply(200, '{"name":"B"}')
    eq(insights_get_app("10"), '{"name":"B"}', "body after 6h")
    eq(#requests, 2, "requests after 6h")
end)

test("caches a 404 as not found", function()
    unblock()
    reply(404)
    eq(insights_get_app("20"), '{"notFound":true}', "body")
    eq(insights_get_app("20"), '{"notFound":true}', "cached body")
    eq(#requests, 1, "requests")
end)

test("other errors are not cached", function()
    unblock()
    reply(403)
    eq(insights_get_app("30"), '{"error":true}', "403")
    table.insert(replies, "throw")
    eq(insights_get_app("30"), '{"error":true}', "failed request")
    eq(#requests, 2, "requests")
end)

test("a 429 blocks every request, with a backoff that doubles up to 30 minutes", function()
    unblock()
    reply(429)
    eq(insights_get_app("40"), '{"rateLimited":true,"retryIn":60}', "first 429")
    eq(insights_get_app("41"), '{"rateLimited":true,"retryIn":60}', "blocked")
    eq(#requests, 1, "no request while blocked")

    local waits = {}
    for _ = 1, 6 do
        now = now + 3600
        reply(429)
        table.insert(waits, insights_get_app("40"):match('"retryIn":(%d+)'))
    end
    eq(table.concat(waits, ","), "120,240,480,960,1800,1800", "backoff")
end)

test("a success resets the backoff", function()
    unblock()
    reply(429)
    insights_get_app("50")
    now = now + 3600
    reply(200, "{}")
    insights_get_app("50")
    now = now + 1
    reply(429)
    eq(insights_get_app("51"), '{"rateLimited":true,"retryIn":60}', "backoff after success")
end)

test("honours a longer Retry-After and treats 5xx like a rate limit", function()
    unblock()
    reply(503, "", { ["Retry-After"] = "300" })
    eq(insights_get_app("60"), '{"rateLimited":true,"retryIn":300}', "retry-after")
    now = now + 299
    eq(insights_get_app("61"), '{"rateLimited":true,"retryIn":1}', "still blocked")
    eq(#requests, 1, "requests")
end)

test("keeps the last valid settings for the web pages", function()
    eq(insights_set_settings('{"storeBox":false}'), "ok", "set")
    eq(insights_get_settings(), '{"storeBox":false}', "get")
    insights_set_settings("not json")
    insights_set_settings("")
    insights_set_settings("{" .. string.rep("x", 5000) .. "}")
    eq(insights_get_settings(), '{"storeBox":false}', "after bad values")
end)

print(string.format("%d passed, %d failed", passed, failed))
os.exit(failed == 0 and 0 or 1)
