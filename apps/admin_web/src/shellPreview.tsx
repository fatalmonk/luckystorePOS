import ReactDOM from 'react-dom/client';
import './styles/fonts.css';
import './lib/i18n';
import './index.css';
import { Preview } from './shellPreviewComponents';

ReactDOM.createRoot(document.getElementById('root')!).render(<Preview />);
