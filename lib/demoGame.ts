import type { GameSummary } from "./types";

export const DEMO_GAME_PGN = `[Event "Live Chess Blitz"]
[Site "Chess.com"]
[Date "2026.11.29"]
[Round "-"]
[White "Alex_Player"]
[Black "Baku_Tactician"]
[Result "0-1"]
[WhiteElo "1240"]
[BlackElo "1265"]
[TimeControl "180"]
[ECO "C50"]
[Opening "Italian Game: Giuoco Pianissimo"]

1. e4 {[%clk 0:02:59]} 1... e5 {[%clk 0:02:58]} 2. Nf3 {[%clk 0:02:57]} 2... Nc6 {[%clk 0:02:56]} 3. Bc4 {[%clk 0:02:55]} 3... Bc5 {[%clk 0:02:54]} 4. c3 {[%clk 0:02:53]} 4... Nf6 {[%clk 0:02:51]} 5. d3 {[%clk 0:02:50]} 5... d6 {[%clk 0:02:49]} 6. O-O {[%clk 0:02:48]} 6... O-O {[%clk 0:02:47]} 7. Nbd2 {[%clk 0:02:45]} 7... a6 {[%clk 0:02:44]} 8. Bb3 {[%clk 0:02:42]} 8... Ba7 {[%clk 0:02:41]} 9. h3 {[%clk 0:02:38]} 9... Be6 {[%clk 0:02:38]} 10. Re1 {[%clk 0:02:33]} 10... Qd7 {[%clk 0:02:34]} 11. Nf1 {[%clk 0:02:27]} 11... Nh5 {[%clk 0:02:29]} 12. Be3 {[%clk 0:02:25.4]} 12... Nf4 {[%clk 0:02:24]} 13. Ng3 {[%clk 0:02:18]} 13... Bxb3 {[%clk 0:02:19]} 14. axb3 {[%clk 0:02:16.5]} 14... Qe6 {[%clk 0:02:15]} 15. d4 {[%clk 0:02:02]} 15... exd4 {[%clk 0:02:11]} 16. Nxd4 {[%clk 0:02:00]} 16... Nxd4 {[%clk 0:02:08]} 17. cxd4 {[%clk 0:01:58.5]} 17... Qg6 {[%clk 0:02:03]} 18. Qf3 {[%clk 0:01:57.1]} 18... Ne6 {[%clk 0:01:58]} 19. Nf5 {[%clk 0:01:49]} 19... Rfe8 {[%clk 0:01:52]} 20. d5 {[%clk 0:01:42]} 20... Ng5 {[%clk 0:01:47]} 21. Qg4 {[%clk 0:01:36]} 21... h5 {[%clk 0:01:43]} 22. Qf4 {[%clk 0:01:34.5]} 22... Nxh3+ {[%clk 0:01:41]} 23. Kh2 {[%clk 0:01:32]} 23... Nxf4 {[%clk 0:01:39]} 0-1`;

export const DEMO_GAME: GameSummary = {
  id: "demo-italian-tactics-2",
  platform: "chesscom",
  url: "https://www.chess.com/games/italian-game",
  pgn: DEMO_GAME_PGN,
  white: "Alex_Player",
  black: "Baku_Tactician",
  whiteElo: 1240,
  blackElo: 1265,
  userColor: "w",
  outcome: "loss",
  opening: "Italian Game: Giuoco Pianissimo",
  openingFamily: "Italian Game",
  eco: "C50",
  openingPly: 10,
  endTime: Date.now() - 8 * 60 * 1000,
  timeControl: "180",
  timeClass: "blitz",
};
