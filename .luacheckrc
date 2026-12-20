-- luacheck config: https://luacheck.readthedocs.io
std = "lua54"
max_line_length = 120

-- functions Millennium calls from the frontend and webkit
globals = { "insights_get_app", "insights_get_achievements", "insights_set_settings", "insights_get_settings", "insights_clear_cache" }
