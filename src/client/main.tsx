import { render } from 'preact';
import '../styles/main.css';
import { App } from './App';
import { createAppApi } from './api';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
render(<App api={createAppApi()} />, root);
