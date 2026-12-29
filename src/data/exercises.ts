import type { Exercise } from '../types';

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

// Mỗi video khớp với link gắn trên tên bài trong "Upper Lower.pdf".
// `cues` chép lại các bước đánh số hiện trong chính video đó.
export const EXERCISES: Exercise[] = [
  {
    id: 'wide-grip-flat-press', name: 'Wide grip flat press', nameVi: 'Đẩy ngực ngang, tay rộng',
    muscle: 'chest', equipment: 'Máy Smith hoặc tạ đòn, ghế phẳng', videoUrl: drive('1miy_PpR_6uCvLKEY0sXkN2r_7qCe8R9Y'), cues: [],
    nameWhy: 'Wide grip = nắm rộng, flat = ghế phẳng, press = đẩy.',
  },
  {
    id: 'close-grip-flat-press', name: 'Close grip flat press', nameVi: 'Đẩy ngực ngang, tay hẹp',
    muscle: 'chest', equipment: 'Máy Smith hoặc tạ đòn, ghế phẳng', videoUrl: drive('1U2Ptft02NnyuRbayr-DL4WB-NzVGJi6p'), cues: [],
    nameWhy: 'Close ở đây là "gần nhau", không phải "đóng": hai tay nắm gần nhau nên dịch là tay hẹp.',
  },
  {
    id: 'incline-press', name: 'Incline press', nameVi: 'Đẩy ngực trên ghế dốc',
    muscle: 'chest', equipment: 'Ghế dốc', videoUrl: drive('1IG1eZIG8hwTf0Wd12KOA3Lg_eeUmFopm'), cues: [],
    nameWhy: 'Incline = độ dốc lên. Tên bài tả cái ghế, không tả hướng đẩy.',
  },
  {
    id: 'pec-deck', name: 'Pec deck', nameVi: 'Ép ngực với máy',
    muscle: 'chest', equipment: 'Máy pec deck', videoUrl: drive('1ZJ904v5QLYAsKcuo1j1ZpHs6ohXqSNu6'), cues: [],
    nameWhy: 'Pec là viết tắt của pectorals (cơ ngực). Pec deck là tên của chiếc máy.',
  },
  {
    id: 'dumbbell-pullover', name: 'Dumbbell pullover', nameVi: 'Kéo tạ đơn qua đầu',
    muscle: 'back', equipment: 'Tạ đơn, ghế phẳng', videoUrl: drive('1ru0T18XJ_LuBYFGHrWapLCxT6f8XVAiR'), cues: [],
    nameWhy: 'Pull over = kéo vòng qua: tạ đi một vòng cung từ sau đầu ra trước.',
  },
  {
    id: 'wide-grip-pulldown', name: 'Wide grip pulldown', nameVi: 'Kéo xô, tay rộng',
    muscle: 'back', equipment: 'Máy lat pulldown', videoUrl: drive('15YjKCY4-MLBZNyeWy-ddUc6EXz3VQ0Wy'), cues: [],
    nameWhy: 'Pull down = kéo xuống. Gọi là "kéo xô" theo cơ được tập: cơ xô (lats).',
  },
  {
    id: 'pull-up', name: 'Pull up', nameVi: 'Hít xà, lòng bàn tay hướng ra trước',
    muscle: 'back', equipment: 'Xà đơn', videoUrl: drive('15YjKCY4-MLBZNyeWy-ddUc6EXz3VQ0Wy'),
    videoNote: 'Tài liệu dùng chung video của Wide grip pulldown cho bài này.', cues: [],
    nameWhy: 'Pull up = kéo (người) lên. Pulldown thì ngược lại: người ngồi yên, kéo thanh xuống.',
  },
  {
    id: 'close-grip-pulldown', name: 'Close grip pulldown', nameVi: 'Kéo xô, tay hẹp',
    muscle: 'back', equipment: 'Máy lat pulldown', videoUrl: drive('1oti3gJL6ZL0BI3-CrpakrROLxwf2aiQN'), cues: [],
    nameWhy: 'Close grip = hai tay nắm gần nhau.',
  },
  {
    id: 'iliac-pulldown', name: 'Iliac pulldown', nameVi: 'Kéo xô, nhắm phần xô dưới',
    muscle: 'back', equipment: 'Dàn cáp hoặc máy lat pulldown', videoUrl: drive('1oti3gJL6ZL0BI3-CrpakrROLxwf2aiQN'),
    videoNote: 'Tài liệu dùng chung video của Close grip pulldown và Chin up cho bài này.', cues: [],
    nameWhy: 'Iliac là xương chậu. Phần xô dưới bám về phía xương chậu nên bài mang tên này.',
  },
  {
    id: 'chin-up', name: 'Chin up', nameVi: 'Hít xà, lòng bàn tay hướng về mình',
    muscle: 'back', equipment: 'Xà đơn', videoUrl: drive('1oti3gJL6ZL0BI3-CrpakrROLxwf2aiQN'),
    videoNote: 'Video quay chung cho Close grip pulldown và Chin up.', cues: [],
    nameWhy: 'Chin = cằm: kéo người lên tới khi cằm qua xà.',
  },
  {
    id: 'wide-grip-row', name: 'Wide grip row', nameVi: 'Kéo ngang, tay rộng',
    muscle: 'back', equipment: 'Máy kéo row ngang', videoUrl: drive('1uHrFKCA8sA77eIAUtgbkrAbKmwl_35qE'), cues: [],
    nameWhy: 'Row = chèo thuyền: động tác kéo về phía người giống lúc kéo mái chèo.',
  },
  {
    id: 'close-grip-row', name: 'Close grip row', nameVi: 'Kéo ngang, tay hẹp',
    muscle: 'back', equipment: 'Máy kéo row ngang', videoUrl: drive('1bP52H9S8eghXVOigDt8KsCeiixp6ZZxw'), cues: [],
    nameWhy: 'Giống Wide grip row nhưng hai tay nắm gần nhau.',
  },
  {
    id: 'kelso-shrug', name: 'Kelso shrug', nameVi: 'Khép bả vai',
    muscle: 'back', equipment: 'Máy kéo row ngang hoặc tạ', videoUrl: drive('1zofZRmQDxBgmCCvg7CK8Hpz5WXFKIm1F'), cues: [],
    nameWhy: 'Shrug = nhún vai. Kelso là tên người phổ biến bài này, nên không dịch.',
  },
  {
    id: 'shoulder-press', name: 'Shoulder press (tay cầm dọc)', nameVi: 'Đẩy vai, tay cầm dọc',
    muscle: 'shoulders', target: 'Vai trước', equipment: 'Tạ đơn, ghế dốc 60°', videoUrl: drive('1UZvsZHgk_Crv8aXQY0OuWsnLHfJIa3Vq'),
    cues: [
      { title: 'Tay rộng bằng vai, tay cầm dọc', detail: 'Thuần shoulder flexion (đưa tay ra trước rồi lên). Không mở nách ra theo phương ngang.' },
      { title: 'Hạ cổ tay xuống ngang mắt đến cằm', detail: 'Đẩy lên xuống thẳng đứng.' },
      { title: 'Ghế dốc 60°', detail: 'Kê chân lên tạ đơn để giữ thân người thẳng hàng (stacked). Không ưỡn lưng, không bung lồng ngực.' },
      { title: 'Nhịp', detail: 'Hạ chậm tối thiểu 2 giây, giữ nhẹ ở dưới, đẩy lên không cần khóa khuỷu.' },
    ],
    nameWhy: 'Press = đẩy tạ rời khỏi người. "Tay cầm dọc" là hai lòng bàn tay hướng vào nhau.',
  },
  {
    id: 'hip-cable-lateral-raise', name: 'Hip cable lateral raise', nameVi: 'Dang tay với cáp đặt ngang cổ tay',
    muscle: 'shoulders', target: 'Vai giữa', equipment: 'Dàn cáp, cuff hoặc tay cầm chữ D', videoUrl: drive('17LfDvsQ1ojPRp9bY6zOb8j7dYchNsmOR'),
    cues: [
      { title: 'Dùng cuff hoặc tay cầm chữ D', detail: 'Tay cầm úp.' },
      { title: 'Đặt cáp ngang cổ tay', detail: 'Lấy mốc lúc thả tay bên thân người. Cáp ở phía trước.' },
      { title: 'Xoay người về phía tập', detail: 'Tập tay phải thì xoay vai và hông trái về bên phải.' },
      { title: 'Nâng theo vòng cung hơi hướng ra trước', detail: 'Lên ngang vai. Không nhấc bả vai.' },
      { title: 'Nhịp', detail: 'Hạ chậm tối thiểu 2 giây, giữ nhẹ ở dưới.' },
    ],
    nameWhy: 'Hip (hông) chỉ độ cao đặt cáp, không phải cơ được tập. Lateral raise = nâng sang bên, nên đây là bài vai.',
  },
  {
    id: 'incline-supinated-curl', name: 'Biceps incline supinated curl', nameVi: 'Cuốn tay trước trên ghế dốc, tay ngửa',
    muscle: 'biceps', equipment: 'Tạ đơn, ghế dốc', videoUrl: drive('1tHMu6ItaZxdwb5Jyijm8bNhTc6acFe3l'), cues: [],
    nameWhy: 'Supinated = lòng bàn tay ngửa lên. Mẹo nhớ: ngửa tay như đang bưng bát súp (soup).',
  },
  {
    id: 'hammer-preacher-curl', name: 'Hammer preacher curl', nameVi: 'Cuốn búa trên ghế preacher',
    muscle: 'biceps', equipment: 'Tạ đơn, ghế preacher', videoUrl: drive('1oQukWDGbnWNNA0wAFOp6jDu0TK2BAUuU'), cues: [],
    nameWhy: 'Hammer = cầm tạ dọc như cầm búa. Preacher = người giảng đạo: ghế tì tay giống bục giảng.',
  },
  {
    id: 'pronated-curl', name: 'Pronated curl', nameVi: 'Cuốn tay sấp',
    muscle: 'forearms', equipment: 'Tạ đòn, tạ đơn hoặc cáp', videoUrl: drive('1Pt7dBqR6H9cPhbFddyXFCiOIq5BgGg3o'), cues: [],
    nameWhy: 'Pronated = lòng bàn tay úp xuống, ngược với supinated.',
  },
  {
    id: 'straight-bar-pushdown', name: 'Straight bar pushdown', nameVi: 'Nhấn cáp tay sau, thanh thẳng',
    muscle: 'triceps', equipment: 'Dàn cáp, thanh thẳng', videoUrl: drive('1nLIV_uh3_3NRHABpxXYeX9o3IERdSZmw'), cues: [],
    nameWhy: 'Push down = đẩy xuống. Straight bar là loại thanh gắn vào cáp.',
  },
  {
    id: 'overhead-extension', name: 'Overhead extension', nameVi: 'Duỗi tay sau qua đầu',
    muscle: 'triceps', equipment: 'Dàn cáp', videoUrl: drive('16lg1ZK4H6Z9bpCynKGNrX1FYs8MEi02L'), cues: [],
    nameWhy: 'Overhead = trên đầu, extension = duỗi khớp. Ở đây là duỗi khuỷu.',
  },
  {
    id: 'leg-extension', name: 'Leg extension', nameVi: 'Duỗi gối',
    muscle: 'quads', equipment: 'Máy leg extension', videoUrl: drive('1U1ZC0mxWEUsztQiEH6RFwPVcuIjzUPx1'), cues: [],
    nameWhy: 'Extension = duỗi. Khớp duỗi là gối nên dịch là "duỗi gối" thay vì "duỗi chân".',
  },
  {
    id: 'leg-press', name: 'Leg press', nameVi: 'Đạp đùi',
    muscle: 'quads', equipment: 'Máy leg press', videoUrl: drive('1wlCAFc9UFDqbHZEcMpnIrlS1Y0zsZMS7'), cues: [],
    nameWhy: 'Press = đẩy. Đẩy bằng chân thì tiếng Việt gọi là "đạp".',
  },
  {
    id: 'smith-squat', name: 'Smith squat', nameVi: 'Squat với máy Smith',
    muscle: 'quads', equipment: 'Máy Smith', videoUrl: drive('1sLFO3T3brka8jBclvg1SDpLn9v5kez-f'), cues: [],
    nameWhy: 'Squat = ngồi xổm. Smith là tên loại máy có thanh đòn chạy trên ray.',
  },
  {
    id: 'leg-curl', name: 'Leg curl', nameVi: 'Gập gối nằm sấp',
    muscle: 'hamstrings', equipment: 'Máy lying leg curl', videoUrl: drive('1GUxKQWRevxe83xrr62PBb4Mo77jxb4Q1'), cues: [],
    nameWhy: 'Curl = cuộn lại: cẳng chân cuộn về phía mông, giống cẳng tay ở biceps curl.',
  },
  {
    id: 'rdl', name: 'RDL', nameVi: 'Romanian deadlift',
    muscle: 'hamstrings', equipment: 'Tạ đòn hoặc tạ đơn, straps', videoUrl: drive('1CGwuJ_QlIdR2kQcut9IJNpLluZoUVQwa'), cues: [],
    nameWhy: 'RDL = Romanian deadlift. Deadlift = nhấc một vật nặng đang nằm yên (dead weight).',
  },
  {
    id: 'sldl', name: 'SLDL', nameVi: 'Deadlift chân gần thẳng',
    muscle: 'hamstrings', equipment: 'Tạ đòn hoặc tạ đơn, straps', videoUrl: drive('1CGwuJ_QlIdR2kQcut9IJNpLluZoUVQwa'),
    videoNote: 'Tài liệu dùng chung video của RDL cho bài này.', cues: [],
    nameWhy: 'SLDL = stiff-leg deadlift. Stiff-leg = chân cứng, tức gối gần như không gập.',
  },
  {
    id: 'hip-extension-45', name: '45 hip extension', nameVi: 'Duỗi hông trên ghế 45°',
    muscle: 'hamstrings', equipment: 'Ghế hyperextension 45°', videoUrl: drive('1CGwuJ_QlIdR2kQcut9IJNpLluZoUVQwa'),
    videoNote: 'Tài liệu dùng chung video của RDL cho bài này.', cues: [],
    nameWhy: '45 là góc nghiêng của ghế. Hip extension = duỗi khớp hông.',
  },
  {
    id: 'hip-thrust', name: 'Hip thrust', nameVi: 'Đẩy hông',
    muscle: 'glutes', equipment: 'Tạ đòn hoặc máy Smith, ghế', videoUrl: drive('1GcNiLXXe7LfWxdoMpMZhfrBpcecYnEi2'), cues: [],
    nameWhy: 'Thrust = đẩy mạnh tới: hông đẩy thẳng lên.',
  },
  {
    id: 'hip-abduction', name: 'Hip abduction', nameVi: 'Mở đùi với máy',
    muscle: 'glutes', equipment: 'Máy hip abduction', videoUrl: drive('1q9lOpfcTvxlRpZmsE0mPVFtCTfKzSwMJ'), cues: [],
    nameWhy: 'Ab- = rời xa (như absent, vắng mặt): đùi đưa ra xa nhau, nên là mở.',
  },
  {
    id: 'hip-adduction', name: 'Hip adduction', nameVi: 'Khép đùi với máy',
    muscle: 'adductors', equipment: 'Máy hip adduction', videoUrl: drive('13nKHlX-2zPACnEzaLfwKL84DO-GWLTH3'), cues: [],
    nameWhy: 'Ad- = hướng vào (như add, thêm vào): đùi đưa vào nhau, nên là khép.',
  },
  {
    id: 'straight-leg-calf-raise', name: 'Straight leg calves raises', nameVi: 'Nhón bắp chân, gối thẳng',
    muscle: 'calves', equipment: 'Máy Smith', videoUrl: drive('1r4odtI7LMoYdrq9XO5cDpXXj58PU5MMz'), cues: [],
    nameWhy: 'Calves là số nhiều của calf (bắp chân). Raise = nâng, tức nhón gót lên.',
  },
];
