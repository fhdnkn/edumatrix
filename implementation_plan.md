# Implementation Plan - Bulk Delete Users

The user wants to be able to select multiple users (or all users) and delete them in bulk.

## Proposed Changes

### UI Components
#### [MODIFY] [UsersList.jsx](file:///d:/Evamatrix/src/features/users/UsersList.jsx)
- **State**: Add `selectedUsers` (Set or Array of IDs).
- **Header**:
    - Add a "Delete Selected" button (visible only when selection > 0).
    - Add a "Select All" checkbox in the table header.
- **Table Row**:
    - Add a checkbox column at the start of each row.
- **Logic**:
    - `toggleSelectAll`: Selects/Deselects all users.
    - `toggleSelectUser`: Selects/Deselects single user.
    - `handleBulkDelete`: Deletes all selected users from Supabase.

## Verification Plan

### Manual Verification
- **Select All**: Click header checkbox, verify all users are selected.
- **Select Single**: Click row checkbox, verify user is added to selection.
- **Bulk Delete**: Select multiple users, click delete button, confirm deletion, verify users are removed from list and Supabase.
