import { createApp } from 'vue'
import PrimeVue from 'primevue/config'
import Aura from '@primeuix/themes/aura'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './styles.css'
import App from './App.vue'
import router from './router'

createApp(App)
  .use(PrimeVue, {
    theme: {
      preset: Aura,
      options: {
        darkModeSelector: '.app-dark',
      },
    },
  })
  .use(router)
  .mount('#app')
