import {announcements} from '../data/navigation';

export function AnnouncementBar() {
  return (
    <div className="announcement">
      <div className="announcement__inner">
        <span>{announcements[0]}</span>
        <span className="announcement__mid">{announcements[1]}</span>
        <span>{announcements[2]}</span>
      </div>
    </div>
  );
}
