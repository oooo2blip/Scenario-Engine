import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '../views/HomeView.vue';
import CreateView from '../views/CreateView.vue';
import SimulationView from '../views/SimulationView.vue';
import CompareView from '../views/CompareView.vue';
import PlaybackView from '../views/PlaybackView.vue';
import EventsView from '../views/EventsView.vue';
import LeaderboardView from '../views/LeaderboardView.vue';

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView
  },
  {
    path: '/create',
    name: 'create',
    component: CreateView
  },
  {
    path: '/simulation/:id',
    name: 'simulation',
    component: SimulationView
  },
  {
    path: '/compare/:scenarioId',
    name: 'compare',
    component: CompareView
  },
  {
    path: '/playback/:pathId',
    name: 'playback',
    component: PlaybackView
  },
  {
    path: '/events',
    name: 'events',
    component: EventsView
  },
  {
    path: '/leaderboard/:scenarioId',
    name: 'leaderboard',
    component: LeaderboardView
  }
];

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes
});

export default router;
