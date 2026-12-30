"use strict";
// Small drawings that tell item types and places apart at a glance. Drawn for this app, one color each, 24 by 24.
const Icons = (() => {
  const SHAPES = {
    "Handgun": '<path d="M3 7h17v4h-8l-1 3H8.500L7 19H3.500L5 11H3z"/><path d="M12 11v2.500"/>',
    "Long gun": '<path d="M1.500 14.500V10.500L6 9h9.500v3H11l-1 4H7.500l.5-4-3.500.5z"/><path d="M15.500 10.500h7M8 9V7h5v2"/>',
    "Melee": '<path d="M20.500 3.500l-1 4.500-9 9-3.500-3.500 9-9z"/><path d="M5 11.500l7.500 7.500M8 16l-4.500 4.500"/>',
    "Weapon mod": '<path d="M12 2.500l8.200 4.750v9.500L12 21.500l-8.200-4.750v-9.500z"/><path d="M13 6.500l-4 6.500h3l-1 4.500 4.500-6.500h-3.200z"/>',
    "Built-in mod": '<path d="M12 2.500l8.200 4.750v9.500L12 21.500l-8.200-4.750v-9.500z"/><circle cx="12" cy="12" r="3.500"/>',
    "Mutator": '<path d="M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/><circle cx="12" cy="12" r="1.700"/>',
    "Amulet": '<path d="M4.500 3c0 6 3 9 7.500 10.500C16.500 12 19.500 9 19.500 3"/><circle cx="12" cy="17.500" r="3.800"/>',
    "Ring": '<circle cx="12" cy="15" r="6.500"/><path d="M9.500 9L8 5.500 10 3h4l2 2.500L14.500 9M8 5.500h8"/>',
    "Relic": '<path d="M12 20.500C6 16.500 3 13 3 9a4.500 4.500 0 0 1 9-1.500A4.500 4.500 0 0 1 21 9c0 4-3 7.500-9 11.500z"/>',
    "Relic fragment": '<path d="M12 3l5 6-2.500 11.500h-5L7 9z"/><path d="M7 9h10M12 9v11.500"/>',
    "Helmet": '<path d="M4 19V11.500a8 8 0 0 1 16 0V19h-5v-5H9v5z"/><path d="M12 3.500V10"/>',
    "Torso armor": '<path d="M8 3.500L3 6l1.500 5L7 10.500V20.500h10V10.500l2.500.5L21 6l-5-2.500c-1 2.500-7 2.500-8 0z"/>',
    "Leg armor": '<path d="M6 3h12l1 18h-5l-2-11-2 11H5z"/><path d="M6 6.500h12"/>',
    "Gloves": '<path d="M7 21v-5L4 11.500 6 10l2 2V5a1.500 1.500 0 0 1 3 0v5V3.500a1.500 1.500 0 0 1 3 0V10 5a1.500 1.500 0 0 1 3 0v11l-1 5z"/>',
    "Trait": '<path d="M12 21V11M12 14c-5 0-7.500-2.500-7.500-7.500C9.500 6.500 12 9 12 14zM12 11c0-4.500 2.500-7.500 7.500-7.500C19.500 8.500 17 11 12 11z"/>',
    "Archetype": '<circle cx="12" cy="8" r="4.500"/><path d="M3.500 21c.5-5 4-7 8.500-7s8 2 8.500 7z"/>',
    "Consumable": '<path d="M9.500 3h5M10.500 3v5L5 17.500a2.200 2.200 0 0 0 2 3.500h10a2.200 2.200 0 0 0 2-3.500L13.500 8V3M7.500 14h9"/>',
    "Concoction": '<path d="M5 7h12v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM17 10h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M9 3.500c-1 1 1 1.500 0 3M13 3.500c-1 1 1 1.500 0 3"/>',
    "Prism": '<path d="M12 3l9.500 17h-19zM12 3v17M12 12l9 7.500M12 12l-9 7.500"/>',
    "Prism fusion": '<circle cx="9" cy="12" r="5.500"/><circle cx="15" cy="12" r="5.500"/>',
    "Prism legendary": '<path d="M12 2.500l2.900 6.300 6.600.8-4.900 4.600 1.300 6.800-5.900-3.400L6.100 21l1.300-6.800L2.500 9.600l6.600-.8z"/>',
    "Perk": '<path d="M12 3l8 3v6c0 4.500-3.500 7.500-8 9.500-4.500-2-8-5-8-9.500V6z"/><path d="M8.500 12l2.500 2.500L15.500 9.500"/>',
    "Skill": '<circle cx="12" cy="12" r="9"/><path d="M13 6l-4.500 7H12l-1 5 4.500-7H12z"/>',
    "Boss Rush pylon": '<path d="M9 21V8l3-5 3 5v13zM5 21h14M9 12h6"/>',
    // places on the map
    coop: '<circle cx="8.500" cy="8" r="3.500"/><circle cx="17" cy="9" r="2.800"/><path d="M2 20c.3-4.500 2.800-6.500 6.500-6.500S14.700 15.500 15 20zM16.500 14.500c3.300 0 5.200 1.700 5.500 5.500h-4"/>',
    injectable: '<path d="M12 22c-4.500-5.500-7-8.500-7-12.500a7 7 0 0 1 14 0C19 13.500 16.500 16.500 12 22z"/><path d="M12 6v4.500M12 13v.200"/>',
    boss: '<path d="M4 11a8 8 0 0 1 16 0v4l-3 1.500V20H7v-3.500L4 15z"/><circle cx="9" cy="11.500" r="1.600"/><circle cx="15" cy="11.500" r="1.600"/><path d="M10.500 20v-2.500M13.500 20v-2.500"/>',
    miniboss: '<path d="M5 5l14 14M19 5L5 19M3.500 15.500l5 5M20.500 15.500l-5 5"/>',
    "overworld POI": '<path d="M5 21V4M5 4.500h13l-3 4 3 4H5"/>',
    vendor: '<path d="M5 8h14l1.500 13h-17zM8.500 10.500V6.500a3.500 3.500 0 0 1 7 0v4"/>',
    book: '<path d="M12 6.500C10 4.500 7 4 3 4v14.500c4 0 7 .5 9 2.500 2-2 5-2.500 9-2.500V4c-4 0-7 .5-9 2.500zM12 6.500V21"/>',
    simulacrum: '<path d="M12 2.500l8.500 5v9l-8.500 5-8.500-5v-9zM3.500 7.500l8.500 5 8.500-5M12 12.500v9"/>',
    moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
    here: '<circle cx="12" cy="12" r="3.500"/><circle cx="12" cy="12" r="8.500"/><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4"/>',
    lock: '<path d="M5 11h14v10H5zM8 11V7.500a4 4 0 0 1 8 0V11"/>',
  };
  /** One icon. The label is read aloud and shows on hover. Without one the icon is only decoration. */
  return (key, label, cls = "") => SHAPES[key] ? `<svg class="ic ${cls}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${label}"><title>${label}</title>` : 'aria-hidden="true">'}${SHAPES[key]}</svg>` : "";
})();
