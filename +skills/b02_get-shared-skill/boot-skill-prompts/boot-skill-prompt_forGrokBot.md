  Please set up the GrokBot shared skills on this computer, test one, and save it as a skill.
  
  0. First ask me which of my bots should get the skill. List my bots by name and let me pick one.
     If I pick a different bot than you, tell me to paste this prompt into that bot's chat, and stop.
  
  Run each step below in a bash shell, one at a time, and show me the output of each step before going on.
  
  1. Check the tools and report their versions: git --version, node --version, bash --version.
     Node must be 22 or newer. If git or Node is missing or too old, stop and tell me. Do not install anything.
  
  2. Make the folder and install the get-shared-skill skill (b02) into it. This also puts skillr.sh there:
     mkdir -p /workspace/grokbot-skills && cd /workspace/grokbot-skills
     curl -fsSL https://raw.githubusercontent.com/suzeeparker/GrokBot_shared-skills/main/%2Bskills/b02_get-shared-skill/scripts/get-shared-skill.sh | bash -s -- b02 ./+skills
     It should end with "Installed at /workspace/grokbot-skills/+skills/b02_get-shared-skill."
     and a line saying skillr.sh was installed.
  
  3. Get the stocks-viewer skill (b21):
     cd /workspace/grokbot-skills && bash ./skillr.sh get b21 +skills
     The first time, it installs npm packages, which can take a few minutes. It should end with
     "OK stocks-viewer v1.1.0: 15 files match MANIFEST.json" and "Installed at /workspace/grokbot-skills/+skills/b21_stocks-viewer."
  
  4. Run the skill:
     cd /workspace/grokbot-skills && bash ./skillr.sh launch b21 fetch-quotes 1M
     It should print a table of tickers (TSLA, SPCX, NVDA, AAPL) for the 1M range.
  
  5. Save the skill for the bot I picked in step 0:
     Read /workspace/grokbot-skills/+skills/b21_stocks-viewer/SKILL.md and save it as one of that bot's skills,
     with the id stocks-viewer (the name: in its front matter). Keep the description the same. Rewrite every
     command in it as an absolute path, for example:
       bash /workspace/grokbot-skills/+skills/b21_stocks-viewer/launch.sh fetch-quotes 1W TSLA,NVDA
     Then, as that bot, run: bash /workspace/grokbot-skills/+skills/b21_stocks-viewer/launch.sh health
     It should end with "4 of 4 checks passed".
  
  Rules:
  - If any step prints a line starting with "Error:" or "FAIL", or a bash error, stop there. Show me the full
    output of that step. Do not try to fix the scripts.
  - Do not edit, move or delete any files under /workspace/grokbot-skills, and do not commit or push anything.
  - Never show tokens, passwords or secrets in the chat.
  - When you are done, give me a short report: which bot got the skill, each step passed or failed, and the
    last few lines of its output.
    