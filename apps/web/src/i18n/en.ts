/** English texts. Its shape is the contract: `vi.ts` must provide every key, or the build fails. */
export const en = {
  meta: {
    title: 'PlayZone — Sports Field Management & Booking System',
    description: 'Multi-sport complex booking, front-desk POS, loyalty, and tournament management.',
  },
  common: {
    loading: 'Loading…',
    noData: 'No data',
    backHome: 'Back to home',
  },
  header: {
    language: 'Language',
    book: 'Book Court',
    pos: 'Front-Desk POS',
    admin: 'Admin',
    login: 'Login',
    register: 'Register',
    signOut: 'Sign out',
  },
  sports: {
    badminton: 'Badminton',
    pickleball: 'Pickleball',
    miniFootball: 'Mini-football',
    tennis: 'Tennis',
    basketball: 'Basketball',
    volleyball: 'Volleyball',
    swimming: 'Swimming',
  },
  home: {
    badge: 'Multi-Sport Facility Platform',
    title: 'Real-time Court & Swimming Lane Reservations',
    intro:
      'Unified online booking, front-desk counter POS, membership loyalty rewards, and tournament court scheduling across seven sports.',
    checkAvailability: 'Check Availability',
    becomeMember: 'Become a Member',
    supportedSports: 'Supported Sports',
    customerTitle: 'Customer Portal',
    customerText:
      'Live slot grid, temporary slot lock, online deposit, rescheduling, loyalty & events.',
    staffTitle: 'Staff Front-Desk POS',
    staffText: 'Walk-in reservations, check-in/out, equipment rentals, beverages, and settlement.',
    adminTitle: 'Admin Console',
    adminText:
      'Facilities, maintenance blocks, dynamic pricing, tournament bulk-blocking & reports.',
  },
  fields: {
    identifier: 'Email or Phone',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm Password',
    currentPassword: 'Current Password',
    newPassword: 'New Password',
    confirmNewPassword: 'Confirm New Password',
    fullName: 'Full Name',
    phone: 'Phone Number',
    preferredSport: 'Preferred Sport',
  },
  login: {
    title: 'Sign In',
    intro: 'Access your PlayZone bookings, loyalty points, or staff portal.',
    registered: 'Account created. You can sign in now.',
    submit: 'Sign In',
    pending: 'Signing in…',
    noAccount: "Don't have an account?",
    create: 'Create one',
  },
  register: {
    title: 'Create Account',
    intro: 'Register to book courts online, earn loyalty points, and join tournaments.',
    submit: 'Register',
    pending: 'Creating account…',
    haveAccount: 'Already registered?',
    signIn: 'Sign in',
  },
  profile: {
    title: 'My Profile',
    points: 'points',
    updated: 'Profile updated.',
    save: 'Save',
    changePassword: 'Change Password',
    passwordChanged: 'Password changed.',
  },
  access: {
    denied: 'Your account does not have access to this page.',
  },
  booking: {
    title: 'Facility Availability & Booking',
    intro: 'Select a sport, date, and time slot to lock your reservation.',
    available: 'Available',
    locked: 'Locked',
    booked: 'Booked',
    maintenance: 'Maintenance',
    tournament: 'Tournament',
    gridPlaceholder: 'Real-time court & swimming lane time-slot grid container.',
  },
  pos: {
    title: 'Front-Desk Operations & POS',
    intro:
      'Manage walk-in reservations, customer check-in/out, equipment rentals, and refreshments.',
    walkInTitle: 'Walk-in Reservation',
    walkInText: 'Book available courts or pool sessions directly on the unified schedule.',
    checkInTitle: 'Check-in & Counter Add-ons',
    checkInText: 'Verify customer arrival and attach rental gear or beverages to active bookings.',
    checkOutTitle: 'Check-out & Settlement',
    checkOutText: 'Settle remaining balance, issue final receipt, and credit loyalty points.',
  },
  admin: {
    title: 'Complex Administration & Analytics',
    intro:
      'Configure sports, facilities, maintenance windows, dynamic pricing, tournaments, and revenue reports.',
    facilitiesTitle: 'Facilities & Dynamic Pricing',
    facilitiesText: 'Manage courts, pool capacities, maintenance blocks, and peak/weekend rates.',
    tournamentsTitle: 'Tournaments & Promotions',
    tournamentsText:
      'Bulk-block tournament facilities, configure membership tiers, and issue vouchers.',
    reportsTitle: 'Revenue & Utilization Reports',
    reportsText: 'Inspect occupancy charts by sport/period and export PDF, Excel, or CSV reports.',
  },
};

export type Dictionary = typeof en;
