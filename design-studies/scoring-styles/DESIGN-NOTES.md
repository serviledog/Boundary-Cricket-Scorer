# Boundary Cricket scoring style studies

Three additional style concepts, each rendered in light and dark. These are proposals, not changes to the installed app.

- **Linework:** open score and player tables with thin structural rules. The scoring keypad uses large invisible cells and quiet dividers rather than filled cards. This is the least visually decorated option.
- **Scoreboard:** a centred total with overs, current rate and required rate on a shared metric strip; each batter has a separate fixed-position panel. Outlined keys and square over markers give it the character of a traditional scoreboard.
- **Field Pad:** a split total/“To win” display, a full-row facing-batter highlight and separated keypad buttons. It prioritises rapid recognition and clear touch boundaries.

All use the same score snapshot: Lakeside 31/3 after 3.5 of 5 overs, target 41, needing 10 from 7 balls. They preserve the 0–3 / 4–6–Other keypad order, four extras, Wicket and Match actions, the current over only, and Back / Match / Teams / Stats / Menu navigation. Batters retain their positions and the facing player is marked with an asterisk. Edit and Undo remain compact. Wickets with no runs show W.

The interactive preview only demonstrates button feedback and optional accent changes. It does not record or change real matches. The six PNGs are deterministic renders of the proposed interface.

The designs avoid continuous animation, gradients, blur and decorative imagery. Actual app energy use needs device profiling; visual simplicity alone is not an energy measurement. Dark pixels can reduce OLED display consumption, while the HONOR X6c uses TFT LCD. For that phone, brightness, refresh behaviour and background/network work deserve particular attention during implementation.

Sources:
- https://www.honor.com/sg/phones/honor-x6c/spec/
- https://developer.android.com/develop/ui/views/theming/darktheme

Validation: rendered at 360 CSS-pixel phone width and in a 320-pixel browser viewport (282-pixel phone surface after preview margins). No script errors, clipped labels, overlapping controls or horizontal overflow were detected. All scoring actions finish above navigation in every light/dark variant. Button preview feedback was checked. No APK was rebuilt.

## Development implementation — 29 October 2026

The three styles are now available alongside the original styles under **Menu → Appearance & Display settings → Style**. Choose light, dark or a custom palette separately. The PNGs above remain concept renders; the app now uses native components with the same existing scoring, correction and player-option actions.

Only the current over appears on the scoring page. Edit opens Balls, including before a delivery has been bowled in the current over. The keypad stays pinned; on short screens the new information panels fit into the measured space above it. Existing styles keep their layout. Chase ball counts and required rates are suppressed when changing or capped over rules make a fixed-ball projection unreliable.

Implementation validation: TypeScript; 131 core tests; six scoring-style interaction tests; six custom-theme interaction tests; 36 browser layout checks using the actual new components at 360×760 and 320×640, light/black themes and 75%, 100%, 125% text scales. No horizontal overflow or current-over clipping in those checks. Android device testing and battery profiling remain separate from browser layout validation.
