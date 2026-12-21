#!/bin/bash
# Runs Panako with the bake-off settings (bakeoff/panako/config.properties). Example: panako.sh store list.txt
exec ~/.local/jdk-25/Contents/Home/bin/java -Dpanako.config=/Users/levonkostandyan/Desktop/DubPlate/bakeoff/panako/config.properties -jar ~/.local/src/Panako/build/libs/panako-2.1-all.jar "$@"
