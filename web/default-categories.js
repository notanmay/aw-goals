/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Copied from ActivityWatch: aw-webui/src/util/classes.ts (defaultCategories).
 * Used only when the user has not saved any categories of their own. */
export const defaultCategories = [
  {
    "name": [
      "Work"
    ],
    "rule": {
      "type": "regex",
      "regex": "Google Docs|Google Sheets|libreoffice|ReText|TextEdit|^Pages$|Obsidian|Microsoft Word|WINWORD|Microsoft Excel|EXCEL\\.EXE|PowerPoint|POWERPNT|Adobe Acrobat|^Acrobat( Reader|\\.exe)?$|AcroRd|Zotero|^Notion(\\.exe)?$"
    }
  },
  {
    "name": [
      "Work",
      "Programming"
    ],
    "rule": {
      "type": "regex",
      "regex": "GitHub|Stack Overflow|BitBucket|Gitlab|vim(rc|diff|tutor)?\\b|Spyder|^kate$|Ghidra|Scite|iTerm|Visual Studio Code|^(Windows)?Terminal(\\.exe)?$|^kitty$|Alacritty|alacritty|WezTerm|wezterm|JetBrains|jetbrains|PyCharm|pycharm|IntelliJ|^idea(64)?\\.exe$|WebStorm|webstorm|DBeaver|dbeaver|^[Pp]ostman(\\.exe)?$"
    }
  },
  {
    "name": [
      "Work",
      "Programming",
      "ActivityWatch"
    ],
    "rule": {
      "type": "regex",
      "regex": "ActivityWatch|\\baw-",
      "ignore_case": true
    }
  },
  {
    "name": [
      "Work",
      "Image"
    ],
    "rule": {
      "type": "regex",
      "regex": "GIMP|Inkscape|^Figma(\\.exe)?$|– Figma|^(Adobe )?(Photoshop|Illustrator)( \\d+|\\.exe)?$"
    }
  },
  {
    "name": [
      "Work",
      "Video"
    ],
    "rule": {
      "type": "regex",
      "regex": "Kdenlive"
    }
  },
  {
    "name": [
      "Work",
      "Audio"
    ],
    "rule": {
      "type": "regex",
      "regex": "Audacity"
    }
  },
  {
    "name": [
      "Work",
      "3D"
    ],
    "rule": {
      "type": "regex",
      "regex": "Blender"
    }
  },
  {
    "name": [
      "Media"
    ],
    "rule": {
      "type": "none"
    }
  },
  {
    "name": [
      "Media",
      "Games"
    ],
    "rule": {
      "type": "regex",
      "regex": "Minecraft|RimWorld"
    }
  },
  {
    "name": [
      "Media",
      "Video"
    ],
    "rule": {
      "type": "regex",
      "regex": "YouTube|Plex|VLC|Netflix"
    }
  },
  {
    "name": [
      "Media",
      "Social Media"
    ],
    "rule": {
      "type": "regex",
      "regex": "reddit|Facebook|Twitter|Instagram|devRant|LinkedIn|Hacker News",
      "ignore_case": true
    }
  },
  {
    "name": [
      "Media",
      "Music"
    ],
    "rule": {
      "type": "regex",
      "regex": "Spotify|Deezer|Amazon Music",
      "ignore_case": true
    }
  },
  {
    "name": [
      "Comms"
    ],
    "rule": {
      "type": "none"
    }
  },
  {
    "name": [
      "Comms",
      "IM"
    ],
    "rule": {
      "type": "regex",
      "regex": "Messenger|Telegram|Signal|WhatsApp|Rambox|Slack|Riot|Element|Discord|Nheko|NeoChat|Mattermost|^Texts$|^(Zoom|zoom\\.us|Zoom\\.exe|zoom)$|Zoom Workplace|Microsoft Teams"
    }
  },
  {
    "name": [
      "Comms",
      "Email"
    ],
    "rule": {
      "type": "regex",
      "regex": "Gmail|Thunderbird|mutt|alpine|Superhuman"
    }
  }
];
