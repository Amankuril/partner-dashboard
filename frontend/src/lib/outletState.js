const STATES = {
  online: { label: 'Online', tone: 'success' },
  rush: { label: 'Online · Rush', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  closed: { label: 'Closed now', tone: 'neutral' },
  offline: { label: 'Offline', tone: 'neutral' },
};

/** The words and badge colour for an outlet's `state` from the API. `closed` = switched on, but outside its hours. */
export const outletState = state => STATES[state?.reason] || STATES.offline;
