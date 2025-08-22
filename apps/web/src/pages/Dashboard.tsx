import { useAuthStore } from '../stores/authStore';

export const Dashboard: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text mb-2">
          Welcome to sserafy!  
        </h1>
        <p className="text-text-secondary">
          Hello, {user?.firstName || user?.email || 'Guitar Player'}! Ready to make some music?
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="card hover:shadow-medium transition-shadow duration-200">
          <div className="card-body">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-primary-100 dark:bg-primary-900 rounded-lg mr-3">
                <svg className="w-6 h-6 text-primary-600 dark:text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-text">Guitar Tuner</h3>
            </div>
            <p className="text-text-secondary">Tune your guitar with precision using our built-in tuner</p>
          </div>
        </div>
        
        <div className="card hover:shadow-medium transition-shadow duration-200">
          <div className="card-body">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-brown-100 dark:bg-brown-800 rounded-lg mr-3">
                <svg className="w-6 h-6 text-brown-600 dark:text-brown-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-text">My Tabs</h3>
            </div>
            <p className="text-text-secondary">Upload, organize, and practice with your guitar tablature collection</p>
          </div>
        </div>
        
        <div className="card hover:shadow-medium transition-shadow duration-200">
          <div className="card-body">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-warm-100 dark:bg-warm-800 rounded-lg mr-3">
                <svg className="w-6 h-6 text-warm-600 dark:text-warm-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-text">Tab Library</h3>
            </div>
            <p className="text-text-secondary">Discover and explore thousands of songs and guitar tabs</p>
          </div>
        </div>
        
        <div className="card hover:shadow-medium transition-shadow duration-200">
          <div className="card-body">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-primary-100 dark:bg-primary-900 rounded-lg mr-3">
                <svg className="w-6 h-6 text-primary-600 dark:text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-text">Guitar Lessons</h3>
            </div>
            <p className="text-text-secondary">Follow structured lessons to improve your guitar skills</p>
          </div>
        </div>
        
        <div className="card hover:shadow-medium transition-shadow duration-200">
          <div className="card-body">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-brown-100 dark:bg-brown-800 rounded-lg mr-3">
                <svg className="w-6 h-6 text-brown-600 dark:text-brown-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1m4 0h1m-6 4h8m-9 3h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-text">Practice Mode</h3>
            </div>
            <p className="text-text-secondary">Get real-time feedback and improve your timing and accuracy</p>
          </div>
        </div>
        
        <div className="card hover:shadow-medium transition-shadow duration-200">
          <div className="card-body">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-warm-100 dark:bg-warm-800 rounded-lg mr-3">
                <svg className="w-6 h-6 text-warm-600 dark:text-warm-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-text">Settings</h3>
            </div>
            <p className="text-text-secondary">Customize your preferences and app appearance</p>
          </div>
        </div>
      </div>
    </div>
  );
};