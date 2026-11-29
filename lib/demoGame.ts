import type { GameSummary } from "./types";

export const DEMO_GAME_PGN = `[Event "Live Chess Blitz"]
[Site "Chess.com"]
[Date "2026.11.28"]
[Round "-"]
[White "Qonaq_Oyuncu"]
[Black "Baki_Ustadi"]
[Result "0-1"]
[WhiteElo "1180"]
[BlackElo "1215"]
[TimeControl "180"]
[ECO "C50"]
[Opening "Italian Game: Giuoco Piano"]

1. e4 {[%clk 0:02:59]} 1... e5 {[%clk 0:02:58]} 2. Nf3 {[%clk 0:02:57]} 2... Nc6 {[%clk 0:02:56]} 3. Bc4 {[%clk 0:02:55]} 3... Bc5 {[%clk 0:02:54]} 4. c3 {[%clk 0:02:52]} 4... Nf6 {[%clk 0:02:50]} 5. d4 {[%clk 0:02:49]} 5... exd4 {[%clk 0:02:47]} 6. cxd4 {[%clk 0:02:46]} 6... Bb4+ {[%clk 0:02:43]} 7. Nc3 {[%clk 0:02:41.5]} 7... Nxe4 {[%clk 0:02:38]} 8. O-O {[%clk 0:02:24]} 8... Bxc3 {[%clk 0:02:30]} 9. bxc3 {[%clk 0:02:22.6]} 9... d5 {[%clk 0:02:25]} 10. Bd3 {[%clk 0:02:18]} 10... O-O {[%clk 0:02:20]} 11. Qc2 {[%clk 0:02:12]} 11... Bf5 {[%clk 0:02:14]} 12. Ng5 {[%clk 0:02:10.4]} 12... Nxg5 {[%clk 0:02:06]} 13. Bxf5 {[%clk 0:02:09]} 13... g6 {[%clk 0:02:01]} 14. Bg4 {[%clk 0:01:55]} 14... Ne4 {[%clk 0:01:56]} 15. Bh6 {[%clk 0:01:53.6]} 15... Re8 {[%clk 0:01:50]} 16. Rfe1 {[%clk 0:01:40]} 16... Qh4 {[%clk 0:01:42]} 17. Bf3 {[%clk 0:01:38.5]} 17... Qxh6 {[%clk 0:01:39]} 18. Bxe4 {[%clk 0:01:35]} 18... Rxe4 {[%clk 0:01:36]} 19. Rxe4 {[%clk 0:01:33.2]} 19... dxe4 {[%clk 0:01:35]} 20. Re1 {[%clk 0:01:31.8]} 20... f5 {[%clk 0:01:32]} 0-1`;

export const DEMO_GAME: GameSummary = {
  id: "demo-italian-blitz-1",
  platform: "chesscom",
  url: "https://www.chess.com/games/italian-game",
  pgn: DEMO_GAME_PGN,
  white: "Qonaq_Oyuncu",
  black: "Baki_Ustadi",
  whiteElo: 1180,
  blackElo: 1215,
  userColor: "w",
  outcome: "loss",
  opening: "Italian Game: Giuoco Piano",
  openingFamily: "Italian Game",
  eco: "C50",
  openingPly: 8,
  endTime: Date.now() - 12 * 60 * 1000,
  timeControl: "180",
  timeClass: "blitz",
};
