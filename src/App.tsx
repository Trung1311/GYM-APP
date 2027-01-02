import { GuideProvider } from './components/Guide';
import { RestTimer } from './components/RestTimer';
import { ToastProvider } from './components/Toast';
import { UpdateBar } from './components/UpdateBar';
import { useRoute } from './lib/router';
import { useStore } from './lib/store';
import { ExerciseDetail } from './pages/ExerciseDetail';
import { ExerciseForm } from './pages/ExerciseForm';
import { History } from './pages/History';
import { Library } from './pages/Library';
import { NotFound } from './pages/NotFound';
import { ProgramDetail, Programs } from './pages/Programs';
import { Today } from './pages/Today';
import { WorkoutPage } from './pages/WorkoutPage';

const NAV = [
  { path: '', label: 'Hôm nay', icon: 'M2 12h20M6 6v12M18 6v12M9 8v8M15 8v8' },
  { path: 'bai-tap', label: 'Bài tập', icon: 'M4 5h16v14H4zM10 9l5 3-5 3z' },
  { path: 'giao-an', label: 'Giáo án', icon: 'M5 4h14v16H5zM9 9h6M9 13h6' },
  { path: 'nhat-ky', label: 'Nhật ký', icon: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4l3 2' },
];

function Page({ path }: { path: string[] }) {
  const [section, id, action] = path;
  switch (section) {
    case undefined: return <Today />;
    case 'tap': return <WorkoutPage />;
    case 'nhat-ky': return <History />;
    case 'giao-an': return id ? <ProgramDetail id={id} /> : <Programs />;
    case 'bai-tap':
      if (!id) return <Library />;
      if (id === 'moi') return <ExerciseForm key="moi" />;
      return action === 'sua' ? <ExerciseForm key={id} id={id} /> : <ExerciseDetail key={id} id={id} />;
    default: return <NotFound />;
  }
}

export function App() {
  const path = useRoute();
  const { data, saveFailed } = useStore();
  const current = path[0] === 'tap' ? '' : path[0] ?? '';
  const hasActive = Boolean(data.active);

  return (
    <ToastProvider>
      <GuideProvider>
        <a className="skip-link" href="#main-content">Chuyển đến nội dung chính</a>
        <nav className="nav" aria-label="Chính">
          <a className="brand" href="#/">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <rect y="14" width="32" height="4" rx="2" fill="#8b8e94" />
              <rect x="6" y="4" width="6.5" height="24" rx="2.5" fill="#c8202f" />
              <rect x="19.5" y="4" width="6.5" height="24" rx="2.5" fill="#1b56b3" />
            </svg>
            Sổ tập gym
          </a>
          <ul>
            {NAV.map((n) => (
              <li key={n.path}>
                <a href={`#/${n.path}`} aria-current={current === n.path ? 'page' : undefined}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={n.icon} /></svg>
                  {n.label}
                  {n.path === '' && hasActive && <span className="nav-dot" aria-label="Đang có buổi tập" />}
                </a>
              </li>
            ))}
          </ul>
          {hasActive && path[0] !== 'tap' && (
            <a className="nav-live" href="#/tap">
              <span className="nav-dot" aria-hidden="true" />
              Đang tập · Quay lại
            </a>
          )}
        </nav>
        <main id="main-content" tabIndex={-1}>
          {saveFailed && <p className="error banner" role="alert">Trình duyệt không cho lưu dữ liệu. Buổi tập sẽ mất khi đóng trang. Hãy tắt chế độ ẩn danh hoặc giải phóng bộ nhớ.</p>}
          <UpdateBar />
          <Page path={path} />
        </main>
        <RestTimer />
      </GuideProvider>
    </ToastProvider>
  );
}
