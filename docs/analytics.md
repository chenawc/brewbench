# Google Analytics events

The tag (`GTM-TQ8QS9FM`, sending to the GA4 property `G-CKFP5MFJHK`) is in `index.html`, so every page has it.
Events are sent by `src/lib/analytics.ts`. Keep this file up to date when adding or renaming one.

## Pages

| Event | Sent when |
|---|---|
| `home_page_view` | Home opens |
| `my_equipment_page_view` | My equipment opens |
| `explore_page_view` | Explore gear opens |
| `kits_page_view` | Recommended kits opens |
| `videos_page_view` | Coffee videos opens |
| `not_found_page_view` | An unknown address opens |

## Actions

| Area | Event | Sent when | Details sent |
|---|---|---|---|
| Navigation | `menu_open` | Side menu opened | |
| Navigation | `nav_click` | Link to another page, or any side menu link | `click_location`, `destination` |
| My equipment | `equipment_form_open` | "Add equipment" pressed | |
| My equipment | `equipment_add`, `equipment_edit`, `equipment_remove` | Gear saved, changed or removed | `category`, `product`, `matched_listing` |
| My equipment | `owned_product_click` | Store link on owned gear or in the add form | `click_location`, `store`; on owned gear also `category`, `product`, `matched_listing` |
| Explore gear | `view_item_list` | A list of picks loads | `category`, `item_count`, products |
| Explore gear | `category_select`, `accessory_select`, `budget_select` | Equipment type, accessory or budget changed | `category` or `option` (budget sends both) |
| Explore gear, Kits | `brew_style_select` | Espresso / Filter / Both changed | `option`, `click_location` |
| Explore gear | `compare_stores`, `store_select` | Store list opened; a store chosen | `product`; `store_count` or `store` |
| Explore gear | `fit_details_open`, `match_summary_open`, `preferences_open` | Compatibility details opened | `product` (fit details) |
| Kits | `kit_select`, `kit_details_open` | Another kit shown; "Why these work together" opened | `kit` |
| Kits | `kit_budget_submit` | Kit built to a budget | `budget`, `option` |
| Kits | `kit_add` | Kit items added to the cart | `kit`, `item_count`, `whole_kit`, `value` |
| Cart | `add_to_cart`, `remove_from_cart` | Cart changes, one event per product | `click_location`, `value`, product |
| Cart | `view_cart`, `cart_clear` | Cart opened; cart cleared | `item_count`; view also sends `value`, products |
| Stores | `store_click` | "See it at" or "Buy" link followed to a store | `click_location`, `store`, `product`, `category`, `value` |
| Videos | `video_click` | Player clicked (once per visit to the page) or "Watch on" link followed | `video`, `method` |
| Errors | `retry_click` | "Try again" pressed | `click_location` |

`store_click` is the one to mark as a key event: people buy on the store's site, so it's the closest thing to a sale we see.

## Good to know

- **Privacy:** notes are never sent. Brand and model are sent only for models we recognise; anything else is `(not recognised)`.
- **Google's own events:** the tag also sends `page_view`, `scroll`, `click` (links to other sites) and similar by itself.
- **Seeing details in reports:** in GA, register the details as event-scoped custom dimensions (Admin → Custom definitions):
  `click_location`, `category`, `option`, `product`, `store`, `kit`, `destination`, `video`, `method`. They fill in from then on.
- **Testing:** events from localhost carry `debug_mode`, so they show in GA's DebugView. The baseline tests block Google Analytics.
- **Not tracked:** `/styleguide` and `/inventory` send no Brewbench events (Google's automatic ones still fire). Video plays
  can't be seen, only clicks into the player.
