// the safe rooms: 当直日誌 (the save point) and 保管箱 (the storage box). x / z on a desk or a table, y its top over the floor.
// 1.11.0 (2026-11-28 #14 「マートのあたりでもセーブポイントを設置して定期的にセーブは行えるように」): three more along the street - the
// carpenter's house (before the mart), the mart's security room (at the mart, whichever way it is passed) and the community hall's
// reception (before 白坂 and the rope). tools/play/save-spacing.mjs checks that every required task has one within reach.
export const SAFE = [
  { room: 'H_TOU', x: 5.2, z: 3.2, y: 0.78, name: '当直室' },
  { room: 'S_SNAKA', x: 204.0, z: -23.9, y: 0.81, name: '佐竹工務店の中の間' },
  { room: 'S_MSEC', x: 56.0, z: 6.4, y: 0.78, name: 'マートの警備室' },
  { room: 'S_KMON', x: 67.9, z: 23.1, y: 0.78, name: '公民館の受付' },
  { room: 'S_YAMA', x: 53.4, z: 23.0, y: 0.92, name: '山とキャンプの店' },
  { room: 'P_KYU', x: 98, z: 3.2, y: 0.76, name: '署の休憩室' },
  // the car park behind the station, on the way to the tower (on a crate of its own: stand)
  { room: 'P_URA', x: 121.7, z: 11.0, y: 0.72, name: '署の裏の駐車場', stand: true },
  { room: 'O_BOSAI', x: 150.5, z: 0.5, y: 0.8, name: '防災センター' },
];
