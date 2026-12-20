# KPlayer behaviour: "when… then…" (v1, 12/12/2026)

[Version française](CONDITIONS.md)

What was built and approved, completed from the code. Each line = a trigger, a condition, the effect, and what happens **if the same gesture is repeated** (golden rule: every button has complete states). The codes refer to [CONTROLS-MAP.md](CONTROLS-MAP.md).

## A. Playback and queue
| Trigger | Condition | Effect | If repeated / reversed |
|---|---|---|---|
| L1 play | empty queue | offers to import (menu above the button) | — |
| L1 play | music or video paused | plays | pause |
| L1 play | playing | pause | plays |
| Space (fullscreen video) | always | play / pause | same |
| L3 next | shuffle off | next track in the queue | — |
| L3 / L2 | shuffle on | random track; previous follows the history | — |
| L3 next | last track and repeat off | stops; repeat "whole playlist": back to the start | — |
| A1 shuffle | always | on, clears the history | off |
| A2 repeat | click | none -> whole playlist -> this track ("1" badge) -> none | 3-step cycle |
| End of a track | repeat "this track" | plays it again | — |
| Double-click a file (Explorer) or file dropped on the player | always | **replaces the queue** and starts at once | — |
| File dropped in the open playlist drawer's list | drawer open | **adds** at the chosen spot, without interrupting | — |
| Video started during music | always | the music pauses (one audio source at a time) | — |
| Spotify track started during a video or local file | always | the local one pauses, sound goes through the Spotify player | — |
| Double-click a Spotify track | album or playlist | the queue becomes that release, from that track | — |
| Double-click a Spotify track | search result, recent, artist page | plays that track alone | — |
| S14 "+" | always | adds the track or release to the playlist (the only way to mix local and Spotify) | — |

## B. Volume
| Trigger | Condition | Effect | If repeated |
|---|---|---|---|
| L7 mute | sound on | mutes, the slider drops to 0 | restores the previous level |
| L6 drag | volume at 0 | mute is kept as is | — |
| L6 drag | volume > 0 | removes mute | — |
| Mouse wheel on the player | pointer on the player | volume ±5 % | — |
| Mouse wheel on the Spotify library | pointer on the list | scrolls the list (**does not touch** the volume) | — |
| Up / down arrows (video) | fullscreen | volume ±5 % | — |
| Volume | output changes (headphones, Bluetooth, sound card) | sound follows the system output | — |

## C. Drawers and panels
| Trigger | Condition | Effect | If repeated |
|---|---|---|---|
| T1 / T3 | cover drawer closed | slides out, TAG button on | closes, TAG off |
| T2 / T4 | playlist drawer closed | slides out, PL on | closes, PL off |
| T5 / T6 pull tab | drawer open | closes | — |
| T7 screen | closed | the top screen slides out (display or video) | slides in |
| T8 notch, Spotify button (S1) | signed out | opens the bottom drawer (sign-in) | closes |
| S1 Spotify button | signed in | opens the library at the top; **the button is green** | closes (does not reopen the display on its own) |
| S1 Spotify button | a video is playing | **switches the top from video to the library**; the top icon becomes "video" to go back | S10 brings back the video |
| S10 | music mode | back to the display (VU) | — |
| Starting a video | the library is shown at the top | **switches to video mode** | — |
| P2 cover | front | flips, info on the back | front |
| Click a Spotify row | always | selects: cover and info in the left drawer, without playing | double-click plays |

## D. Window
| Trigger | Condition | Effect | If repeated |
|---|---|---|---|
| V2 close | 1st click | **arms**: the screw changes and **V3 "minimize" appears** | 2nd click **within 3 s**: pauses, saves, closes; no 2nd click: disarms and V3 disappears |
| V3 minimize | only visible when V2 is armed | mini player, movable | double-click on it or Escape: comes back, **with the panels as they were** |
| V6 always on top | **off at first launch** | window always above others | off |
| V4 / V5 | always | previous / next design (soft fade) | — |
| V7 language | always | next language, remembered | cycle |
| Drag the player | pointer on a spot with no button | moves the window ("hand" cursor) | — |
| First launch | always | player **centred** on screen; design no. 1 = Lueur | — |
| Resizing the player | with the mouse | smooth proportional zoom; **minimum size enforced** | — |

## E. Video
| Trigger | Condition | Effect | If repeated |
|---|---|---|---|
| E2 enlarge | player screen | fullscreen | — |
| Double-click on the picture | player screen -> fullscreen; fullscreen -> window | — | window -> fullscreen |
| E3 / E8 detach | fullscreen or player | window, video aspect ratio kept | E9: back to fullscreen |
| E9 | fullscreen | exits | — |
| E9 | window | back to fullscreen | — |
| E12 cross | window | sends the video back to the player | — |
| E12 cross | fullscreen | exits fullscreen | — |
| Escape | fullscreen | exits; if a CC menu is open, **closes the menu first**; in mini mode: comes back | — |
| E4 "i" | fullscreen **only** | the info box slides in; click on it: flips | click "i" again: it leaves |
| Fullscreen -> window | info box open | the box **closes on its own** | — |
| E4 | window | the button does not exist | — |
| Fullscreen | a few seconds without movement | control bar, cross and Spotify logo fade out | a movement brings them back |
| Fullscreen | pointer at the bottom / on the bar | bar visible | — |
| Info box open | always | **the bar stays visible** | — |
| E13 handles | window | resizes **keeping the aspect ratio**, opposite corner fixed | — |
| New video in window mode | always | the window takes the new video's aspect ratio, same centre | — |
| Narrow window (9:16 at least) | always | no "Detach", volume at bottom left, smaller playback buttons | — |
| E10 / A1 | **a video is loaded** | the player's shuffle button **becomes** "subtitles and audio" and opens two labels: Subtitles (None, tracks, *Open a file…*) and Audio (languages, or "Single audio track") | click elsewhere or Escape: closes; the chosen entry is ticked and a short message confirms it |

## F. Spotify
| Trigger | Condition | Effect | If repeated |
|---|---|---|---|
| S5 sign in | Client ID entered | authorization, then "signed in" state (the button turns green) | S7 signs out, back to black |
| Library open | always | tabs; the first one is Playlists | — |
| Playlists tab | always | sorted by **last played** | — |
| New releases tab | genre chips | releases of that genre; infinite scroll | — |
| Search (S9) | text typed | results: artists first, then albums, EPs, singles | — |
| Click an artist name | anywhere in the library, the left drawer and the player | opens their page (popular tracks, then discography) | S17 back |
| Result row | single track | **SG** badge; EP, album: badge of their type; playlist: **PL** | — |
| Hover a row's cover | always | discreet heart (outline) | click: filled; click again: outline |
| Heart of a **track** | always | **red**; linked to the player's heart and the left drawer's | reverse |
| Heart of a **release** (album, EP) | always | **green** (Spotify colour) | reverse |

## G. Help and menus
| Trigger | Condition | Effect | If repeated |
|---|---|---|---|
| Hover a button | always | "sticky label" tooltip with the function's name (never a system tooltip) | disappears |
| Click a button | with the mouse | **no focus outline**; the feedback is a colour change | — |
| V1 import, or L1 play with an empty queue | always | four-entry menu: *Files…*, *A folder…*, *A design…* (imports a design), *Spotify…* | click elsewhere: closes |
| Label menu (all) | always | the chosen entry turns to the accent colour (no underline) | click elsewhere: closes |
| Right-click on the player | always | nothing: the system menu is removed on purpose | — |
| File dragged over the player | always | "Drop to add" message | — |

## Writing rule for design creators
For each button, describe at least: what the **first click** does, what the **second** does, the visible state (on / off / colour), and the condition in which the button does not exist.
