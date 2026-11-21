local logger = require("logger")
local millennium = require("millennium")

local function on_load()
    logger:info("loaded")
    millennium.ready()
end

return {
    on_load = on_load,
    on_unload = function() end,
    on_frontend_loaded = function() end,
}
