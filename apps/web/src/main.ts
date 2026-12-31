import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import { detectLocale, i18n, setI18nLocale } from './locales';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

setI18nLocale(detectLocale());

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.use(i18n);
app.mount('#app');
