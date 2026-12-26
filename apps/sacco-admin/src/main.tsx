import { loadAvailableApis } from '@saccosphere/api-client'

// Learn which optional API areas the server has before the router is built:
// routes and menu entries for areas it lacks are left out (bootstrap.tsx and
// router.tsx read availableApis when they load).
void loadAvailableApis().finally(() => import('./bootstrap'))
