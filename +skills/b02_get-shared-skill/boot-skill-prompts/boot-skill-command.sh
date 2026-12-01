#!/bin/bash
mkdir /Users/Shared/Repos/GrokBot_shared-skills
   cd /Users/Shared/Repos/GrokBot_shared-skills

  curl -fsSL https://raw.githubusercontent.com/suzeeparker/GrokBot_shared-skills/main/+skills/b02_get-shared-skill/scripts/get-shared-skill.sh | bash -s -- b02 ./+skills
  bash skillr.sh get b21 +skills
  bash skillr.sh launch b21 fetch-quotes 1M