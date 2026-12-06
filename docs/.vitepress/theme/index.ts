import DefaultTheme from 'vitepress/theme';
import HomeLayout from './HomeLayout.vue';
// oxlint-disable-next-line import/no-unassigned-import -- documentation stylesheet
import './style.css';

export default { ...DefaultTheme, Layout: HomeLayout };
