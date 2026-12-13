# Next rounds, in order

1. `docs/rounds/RR-22.md`. Skip it if `docs/rounds/RR-22-report.md` exists.
2. `docs/rounds/RR-23.md`. Skip it if `docs/rounds/RR-23-report.md` exists.
3. `docs/rounds/RR-24.md`. Skip it if `docs/rounds/RR-24-report.md` exists.
4. `docs/rounds/RR-25.md`. Skip it if `docs/rounds/RR-25-report.md` exists.
5. `docs/rounds/RR-26.md`. Skip it if `docs/rounds/RR-26-report.md` exists.
6. `docs/rounds/RR-27.md`. Skip it if `docs/rounds/RR-27-report.md` exists.
7. `docs/rounds/RR-28.md`. Skip it if `docs/rounds/RR-28-report.md` exists.
8. `docs/rounds/RR-29.md`. Skip it if `docs/rounds/RR-29-report.md` exists.
9. `docs/rounds/RR-31.md`. Skip it if `docs/rounds/RR-31-report.md` exists.
10. `docs/rounds/RR-32.md`. Skip it if `docs/rounds/RR-32-report.md` exists.
11. `docs/rounds/RR-33.md`. Skip it if `docs/rounds/RR-33-report.md` exists.
12. `docs/rounds/RR-34.md`. Skip it if `docs/rounds/RR-34-report.md` exists.
13. `docs/rounds/RR-35.md`. Skip it if `docs/rounds/RR-35-report.md` exists.
14. `docs/rounds/RR-36.md`. Skip it if `docs/rounds/RR-36-report.md` exists.
15. `docs/rounds/RR-37.md`. Skip it if the RR-36 report already says main was merged in.

**From now on, do not wait for GitHub's checks and do not poll GitHub's API.** It is rate-limited and shared by every builder on this network. Push and go straight on to the next round. Write "GitHub: left to the reviewer" in the report. The reviewer watches the checks and sends a fix round if one fails.

Do the first one that is not done yet. **When all are done, do not stop yet:** run `sleep 600`, then read this file again, up to 12 times (two hours). The reviewer adds rounds here while you work. Stop only if nothing new has appeared after the 12th look.
