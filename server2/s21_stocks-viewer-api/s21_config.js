// Settings for s21_stocks-viewer-api.
// Secrets belong in .env, not in this file.

var _FVARS = {
  "APP_VERSION"     : "1.00",

  "HOST"            : "0.0.0.0",
  "PORT"            :  50071,

// The skill's public entry point. Override with SKILL_LAUNCH in .env.
// Relative to this folder: server2/s21_stocks-viewer-api -> repo root -> +skills.
  "SKILL_LAUNCH"    : '../../+skills/b21_stocks-viewer/launch.sh',

  "DEFAULT_TICKERS" : ['TSLA', 'SPCX', 'NVDA', 'AAPL'],
  "VALID_RANGES"    : ['1D', '1W', '1M', '6M', '1Y'],
  "MAX_TICKERS"     :  8,
  "TICKER_PATTERN"  : /^[A-Z0-9.^=-]{1,12}$/,

// Ranges whose times keep the clock part (YYYY-MM-DDTHH:MM); the others are dates only.
  "INTRADAY_RANGES" : ['1D', '1W'],

  "CACHE_TTL_MS"    : 60 * 1000,
  "FETCH_TIMEOUT_MS": 90 * 1000,
   }
//-------------------------------------------------------------------------------------------
// End of _FVARS

   if (typeof(window)  != 'undefined') {  window.FVARS  = _FVARS; var aGlobal = "window"  }
   if (typeof(process) != 'undefined') {  process.FVARS = _FVARS; var aGlobal = "process" }

//console.log( `${aGlobal}.FVARS:`, fmtFVARS( JSON.stringify( _FVARS, "", 2 ).split("\n") ).join("\n") )
  function fmtFVARS( mFVars ) { return mFVars.map( a => a.replace( /: "/g, `:${''.padEnd(22-(a.indexOf(":")))} "` ) ) }

export default _FVARS;
