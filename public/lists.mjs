// 加入课程时的下拉选项。要加学校，直接在这里加一行。
export const OTHER = '其他';
export const SCHOOLS = [
  { group: '瑞士联邦理工', items: ['ETH Zürich 苏黎世联邦理工学院', 'EPFL 洛桑联邦理工学院'] },
  { group: '瑞士综合大学', items: ['Universität Zürich 苏黎世大学', 'Universität Basel 巴塞尔大学', 'Universität Bern 伯尔尼大学', 'Université de Fribourg 弗里堡大学', 'Université de Genève 日内瓦大学', 'Université de Lausanne 洛桑大学', 'Universität Luzern 卢塞恩大学', 'Université de Neuchâtel 纳沙泰尔大学', 'Universität St. Gallen 圣加仑大学', 'USI 瑞士意大利语区大学'] },
  { group: '瑞士应用科学大学', items: ['ZHAW 苏黎世应用科学大学', 'ZHdK 苏黎世艺术大学', 'FHNW 西北应用科学大学', 'BFH 伯尔尼应用科学大学', 'HSLU 卢塞恩应用科学大学', 'OST 东部应用科学大学', 'HES-SO 西部应用科学大学', 'SUPSI 南部应用科学大学', 'FHGR 格劳宾登应用科学大学'] },
];
// 学期按今天的日期自动算：8 月到次年 1 月是秋季学期，2 月到 7 月是春季学期
export function terms(d = new Date()) {
  const m = d.getMonth() + 1; let y = m === 1 ? d.getFullYear() - 1 : d.getFullYear(), fall = m >= 8 || m === 1; const out = [];
  for (let i = 0; i < 4; i++) { out.push(fall ? `${y} 秋季` : `${y} 春季`); if (fall) y++; fall = !fall; }
  return out;
}
