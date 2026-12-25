import { activityData } from './dashboardData';

export default function ActivityFeed() {
  return (
    <div className="bg-background-100 rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground-200">Recent Activity</h3>
        <button className="text-[11px] font-medium text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1">
          View All <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>

      <div className="flex-1 space-y-1 max-h-[360px] overflow-y-auto pr-1">
        {activityData.map((activity, index) => (
          <div
            key={activity.id}
            className="flex items-start gap-3 py-2.5 px-2 rounded-xl hover:bg-background-200/40 transition-all duration-150 cursor-default"
          >
            <div className={`w-8 h-8 rounded-xl ${activity.iconBg} flex items-center justify-center flex-shrink-0 mt-0.5`}>
              <i className={`${activity.icon} ${activity.iconColor} text-[13px]`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-semibold text-foreground-200 leading-snug">{activity.title}</p>
              <p className="text-[11px] text-foreground-500 mt-0.5 leading-relaxed">{activity.detail}</p>
              <p className="text-[10px] text-foreground-600 mt-1.5 font-medium">{activity.time}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}