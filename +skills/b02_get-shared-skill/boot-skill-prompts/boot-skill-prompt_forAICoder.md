  Please set up the GrokBot shared skills in this folder and test one of them. Run each step in a bash
  terminal in the current folder, one at a time, and show me the output of each step before going on.
  
  1. Check the tools and report their versions: git --version, node --version, bash --version.
     Node must be 22 or newer. If git or Node is missing or too old, stop and tell me what to install.
     Do not install anything yourself and do not use sudo.

  2. Define REPO_DIR wherever you want the shared skills to be saved, e.g. on a Mac 
     Define REPO_DIR = '/Users/Shared/Repos/GrokBot_shared-skills`

  3. Install the get-shared-skill skill (b02) into ${REPO_DIR}/+skills. This also puts skillr.sh in this folder:
     curl -fsSL https://raw.githubusercontent.com/suzeeparker/GrokBot_shared-skills/main/%2Bskills/b02_get-shared-skill/scripts/get-shared-skill.sh | bash -s -- b02 ./+skills
     It should end with "Installed at .../+skills/b02_get-shared-skill." and a line saying skillr.sh was installed. 
     Copy the skillr.sh script into the parent folder ${REPO_DIR}. Then run: ls -la skillr.sh
  
  4. Get the stocks-viewer skill (b21) into ./+skills:
     bash ./skillr.sh get b21 +skills
     The first time, it installs npm packages, which can take a few minutes. It should end with
     "OK stocks-viewer v1.1.0: 15 files match MANIFEST.json" and "Installed at .../+skills/b21_stocks-viewer."
  
  5. Run the skill:
     bash ./skillr.sh launch b21 fetch-quotes 1M
     It should print a table of tickers (TSLA, SPCX, NVDA, AAPL) for the 1M range.
  
  Rules:
  - If any step prints a line starting with "Error:" or "FAIL", or a bash syntax error, stop there.
    Show me the full output of that step and the output of bash --version. Do not try to fix the scripts.
  - Do not edit, move or delete any files, and do not commit or push anything.
  - When you are done, give me a short report: each step, passed or failed, and the last few lines of its output.
  
  The prompt calls bash ./skillr.sh instead of ./skillr.sh so it works even if the file isn't marked executable after the download. It also asks for bash --version: macOS comes with bash 3.2, and if a script breaks on
  the Mac, that's the first thing I'll need to know.