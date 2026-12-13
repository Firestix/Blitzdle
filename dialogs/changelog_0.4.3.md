**v0.4.3b:**
- Finished custom games are now saved in local storage. Playing a custom game that you've played before now opens a dialog showing the results. You can copy a share link or play that game again. Playing it again will remove it from storage.
- Fixed that finished daily games were not setting their expire times properly.
- Share links for daily games now show the correct time and date.

**v0.4.3a:** Fixed that finished daily games would lock players out of the next day's game when started around 2 hours before the new daily game time.

## v0.4.3
### 12/5/2026
#### New Daily Game Schedule
Daily games now refresh based on UTC time instead of the device's timezone. New daily games will now be available at 2:00 AM UTC every day. See the table below for conversions to a few timezones.

| Timezone    | New Daily Game Time |
|-------------|---------------------|
| **UTC/GMT** | 2:00 AM             |
| **EST**     | 9:00 PM             |
| **MST**     | 7:00 PM             |
| **PST**     | 6:00 PM             |

#### Other Changes
- Reduced odds of playing 4 or 6 letter games to 10% (90% for 5, 5% for 4, 5% for 6).
- Dialog that appears when you try to open a daily game you've completed now shows a countdown timer for when the next daily game can be played.

#### Fixes
- Updated icons.
- Removed extra newline from share texts with share links disabled.