// Fundi Kijanjani — Shared Platform Constants

export const ADMIN_EMAIL = 'magembemaduhu624@gmail.com';

export const DEFAULT_CATEGORIES = [
  { id: 'pc-laptop-repair', slug: 'pc-laptop-repair', name: 'PC and Laptop Repair', nameSw: 'Matengenezo ya PC na Laptop', icon: 'laptop', description: 'Motherboards, screens, batteries, keyboards, and overheating fixes.', sortOrder: 1, active: true },
  { id: 'desktop-computer-repair', slug: 'desktop-computer-repair', name: 'Desktop Computer Repair', nameSw: 'Matengenezo ya Kompyuta za Mezani', icon: 'monitor', description: 'Power supplies, RAM/SSD upgrades, graphics cards, and assembly.', sortOrder: 2, active: true },
  { id: 'mobile-phone-repair', slug: 'mobile-phone-repair', name: 'Mobile Phone Repair', nameSw: 'Matengenezo ya Simu', icon: 'smartphone', description: 'Cracked screens, charging ports, batteries, water damage, and boards.', sortOrder: 3, active: true },
  { id: 'tablet-repair', slug: 'tablet-repair', name: 'Tablet Repair', nameSw: 'Matengenezo ya Tablet', icon: 'tablet', description: 'Touchscreen digitizers, batteries, speakers, and charging repairs.', sortOrder: 4, active: true },
  { id: 'printer-repair', slug: 'printer-repair', name: 'Printer Repair', nameSw: 'Matengenezo ya Printer', icon: 'printer', description: 'Paper jams, print heads, toner systems, and network printer setup.', sortOrder: 5, active: true },
  { id: 'television-repair', slug: 'television-repair', name: 'Television Repair', nameSw: 'Matengenezo ya Televisheni', icon: 'tv', description: 'LED, LCD, Smart TV backlights, power boards, and HDMI repair.', sortOrder: 6, active: true },
  { id: 'networking-router-repair', slug: 'networking-router-repair', name: 'Networking and Router Repair', nameSw: 'Mitandao na Router', icon: 'wifi', description: 'Wi-Fi configuration, LAN cabling, routers, switches, and hotspots.', sortOrder: 7, active: true },
  { id: 'cctv-security-systems', slug: 'cctv-security-systems', name: 'CCTV and Security Systems', nameSw: 'CCTV na Mifumo ya Usalama', icon: 'camera', description: 'IP/analog camera installation, DVR/NVR setup, and remote viewing.', sortOrder: 8, active: true },
  { id: 'software-installation', slug: 'software-installation', name: 'Software Installation', nameSw: 'Ufungaji wa Programu', icon: 'package', description: 'Office suites, antivirus, creative apps, drivers, and virus removal.', sortOrder: 9, active: true },
  { id: 'os-installation', slug: 'os-installation', name: 'Operating System Installation', nameSw: 'Ufungaji wa Mifumo Endeshi', icon: 'cpu', description: 'Windows, Linux, and macOS clean installs, dual-boot, and updates.', sortOrder: 10, active: true },
  { id: 'data-recovery', slug: 'data-recovery', name: 'Data Recovery', nameSw: 'Urejesho wa Data', icon: 'hard-drive', description: 'Recovering lost files from HDD, SSD, USB drives, and memory cards.', sortOrder: 11, active: true },
  { id: 'electronic-appliances', slug: 'electronic-appliances', name: 'Electronic Appliances', nameSw: 'Vifaa vya Kielektroniki', icon: 'zap', description: 'Audio systems, UPS units, projectors, stabilizers, and small electronics.', sortOrder: 12, active: true },
  { id: 'other-electronics', slug: 'other-electronics', name: 'Other Electronics', nameSw: 'Vifaa Vingine', icon: 'wrench', description: 'Specialized diagnostics and custom electronics repair services.', sortOrder: 13, active: true },
];

export const TANZANIA_REGIONS = [
  'Dar es Salaam', 'Arusha', 'Dodoma', 'Mwanza', 'Mbeya', 'Morogoro',
  'Tanga', 'Kilimanjaro', 'Zanzibar Urban/West', 'Pwani', 'Iringa',
  'Tabora', 'Kagera', 'Mtwara', 'Ruvuma', 'Shinyanga', 'Singida',
  'Kigoma', 'Mara', 'Lindi', 'Manyara', 'Geita', 'Simiyu', 'Njombe',
  'Katavi', 'Rukwa', 'Songwe', 'Pemba North', 'Pemba South',
  'Zanzibar North', 'Zanzibar South/Central',
];

export const AVAILABILITY_STATES = {
  available: { label: 'Available', labelSw: 'Anapatikana', className: 'status-available' },
  busy: { label: 'Busy', labelSw: 'Ana Shughuli', className: 'status-busy' },
  unavailable: { label: 'Unavailable', labelSw: 'Hapatikani', className: 'status-unavailable' },
};

export const VERIFICATION_STATES = {
  pending: { label: 'Pending Review', className: 'wf-pending' },
  verified: { label: 'Verified Technician', className: 'wf-verified' },
  rejected: { label: 'Verification Rejected', className: 'wf-rejected' },
  suspended: { label: 'Suspended', className: 'wf-suspended' },
};

export const REQUEST_STATUSES = [
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'awaiting_device', label: 'Awaiting Device' },
  { key: 'device_received', label: 'Device Received' },
  { key: 'under_diagnosis', label: 'Under Diagnosis' },
  { key: 'awaiting_customer_approval', label: 'Awaiting Customer Approval' },
  { key: 'repairing', label: 'Repairing' },
  { key: 'ready_for_collection', label: 'Ready for Collection' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export const STATUS_LABEL_MAP = Object.fromEntries(REQUEST_STATUSES.map((s) => [s.key, s.label]));

export const ACTIVE_REQUEST_STATUSES = [
  'accepted', 'awaiting_device', 'device_received', 'under_diagnosis',
  'awaiting_customer_approval', 'repairing', 'ready_for_collection', 'out_for_delivery',
];

export const SERVICE_METHODS = {
  drop_off: { key: 'drop_off', techOpt: 'dropOff', label: 'Customer Drop-off', description: 'Bring your device to the technician workshop.' },
  home_visit: { key: 'home_visit', techOpt: 'homeVisit', label: 'Technician Home Visit', description: 'Technician visits your home or office.' },
  pickup: { key: 'pickup', techOpt: 'pickup', label: 'Device Pickup', description: 'Technician collects the device from your location.' },
  delivery: { key: 'delivery', techOpt: 'delivery', label: 'Pickup & Delivery', description: 'Device is returned to you after repair.' },
  remote: { key: 'remote', techOpt: 'remote', label: 'Remote Assistance', description: 'Software support handled remotely online.' },
};

export const PRICING_METHODS = {
  fixed: 'Fixed Price',
  hourly: 'Hourly Rate',
  inspection: 'After Inspection',
  negotiable: 'Negotiable',
};

export const WORKING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
