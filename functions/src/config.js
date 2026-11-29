const APP_CONFIG = Object.freeze({
  firebaseProjectId: 'website-rpa-519cc',
  siteName: 'Riba Prea Apriansa - Profesional Personal Website',
  senderName: 'RPA X ZEXRAPS Security',
  otpExpirySeconds: 180,
  sessionExpirySeconds: 12 * 60 * 60,
  recoveryExpirySeconds: 10 * 60,
  faceMatchThreshold: 0.6,
  schemas: {
    Site_Profile: { prefix: 'PRF', id: 'ProfileID', headers: ['ProfileID', 'FullName', 'Title', 'Subtitle', 'Hero_Description', 'HeroImage_URL', 'Action_Button', 'Headline', 'Bio', 'Avatar_URL', 'Cover_URL', 'Location', 'Email', 'WhatsApp', 'Website_URL', 'Status'] },
    Web_Branding: { prefix: 'BRD', id: 'BrandID', headers: ['BrandID', 'Site_Name', 'Logo_URL', 'Favicon_URL', 'Status', 'Guestbook_Status', 'Splash_Title', 'Splash_Description', 'Splash_Badge_Text', 'Splash_Status_Text', 'Splash_Button_Text', 'Font_Family', 'Font_URL'] },
    Social_Links: { prefix: 'SOC', id: 'SocialID', headers: ['SocialID', 'Platform', 'Section', 'Icon', 'URL', 'SortOrder', 'Status'] },
    Portfolio: { prefix: 'PRJ', id: 'ProjectID', headers: ['ProjectID', 'Title', 'Description', 'CoverImage_URL', 'Link', 'Status'] },
    Gallery: { prefix: 'GAL', id: 'GalleryID', headers: ['GalleryID', 'Title', 'Description', 'Image_URL', 'Category', 'Date', 'Status', 'Video_URL', 'Like_Count'] },
    Blog: { prefix: 'BLG', id: 'BlogID', headers: ['BlogID', 'Title', 'Excerpt', 'Content', 'CoverImage_URL', 'Author', 'PublishDate', 'Status', 'Video_URL', 'Download_URL', 'Like_Count'] },
    Career_Timeline: { prefix: 'CAR', id: 'CareerID', headers: ['CareerID', 'Year', 'Title', 'Organization', 'Description', 'Location', 'Status'] },
    Documents: { prefix: 'DOC', id: 'DocumentID', headers: ['DocumentID', 'Title', 'Description', 'File_URL', 'FileType', 'Category', 'Status', 'AccessLevel', 'RequiresLogin', 'Preview_URL', 'DownloadEnabled', 'CreatedAt', 'UpdatedAt'] },
    Help_Legal: { prefix: 'HLP', id: 'HelpLegalID', headers: ['HelpLegalID', 'Category', 'SubCategory', 'Title', 'Content', 'Image_URL', 'SortOrder', 'Status'] },
    Live_Chat: { prefix: 'CHT', id: 'ID', headers: ['ID', 'Sender_Name', 'Sender_Role', 'Room', 'Message', 'Timestamp'] },
    Bookmarks: { prefix: 'BKM', id: 'BookmarkID', headers: ['BookmarkID', 'UserID', 'ContentType', 'ContentID', 'Date', 'Status'] },
    Users: { prefix: 'USR', id: 'UserID', headers: ['UserID', 'FullName', 'Username', 'BirthInfo', 'Company', 'CompanyAddress', 'Position', 'Email', 'WhatsApp', 'Password', 'FaceData', 'FaceFront_URL', 'FaceRight_URL', 'FaceLeft_URL', 'Role', 'DeviceInfo', 'LocationIP', 'GeoLocation', 'CreatedAt', 'Status', 'FirstName', 'MiddleName', 'LastName', 'FaceDescriptors', 'Profile_Image_URL'] },
    Visitor_Attendance: { prefix: 'ATT', id: 'AttendanceID', headers: ['AttendanceID', 'Timestamp', 'FullName', 'Age', 'Email', 'BrowserInfo', 'LocationIP'] },
    System_Logs: { prefix: 'LOG', id: 'LogID', headers: ['LogID', 'Timestamp', 'User', 'Action', 'TargetSheet', 'TargetID', 'OldData', 'Description'] }
  },
  legacyCollections: {
    Home: { target: 'Site_Profile' },
    Profile: { target: 'Site_Profile' },
    Contact: { target: 'Site_Profile' },
    Dynamic_Menu: { target: 'Social_Links' },
    Privacy_Policy: { target: 'Help_Legal', category: 'privacy' },
    Terms_Conditions: { target: 'Help_Legal', category: 'terms' },
    Bantuan: { target: 'Help_Legal', category: 'bantuan' },
    Visitor_Sessions: { target: 'System_Logs' },
    Visitor_Consents: { target: 'System_Logs' }
  },
  publicReadCollections: [
    'Site_Profile', 'Web_Branding', 'Social_Links', 'Portfolio', 'Gallery',
    'Blog', 'Career_Timeline', 'Help_Legal', 'Live_Chat', 'Banners', 'Popups',
    'Notifications', 'Visitor_Attendance', 'Users'
  ],
  loginRequiredCollections: ['Documents', 'Bookmarks', 'System_Logs'],
  visitorInsertCollections: ['Bookmarks', 'Live_Chat', 'System_Logs'],
  publicInsertCollections: ['Live_Chat', 'System_Logs'],
  hardDeleteCollections: ['Live_Chat', 'System_Logs', 'Visitor_Attendance']
});

function resolveCollection(requestedName) {
  const name = String(requestedName || '').trim();
  return APP_CONFIG.legacyCollections[name] || { target: name, category: null };
}

module.exports = { APP_CONFIG, resolveCollection };
