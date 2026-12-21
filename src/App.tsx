import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { PodsProvider, usePods } from './context/PodsContext';
import { CreatePodScreen } from './screens/CreatePodScreen';
import { DiscoverScreen } from './screens/DiscoverScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { MenuCartScreen } from './screens/MenuCartScreen';
import { MyPodsScreen } from './screens/MyPodsScreen';
import { PodDetailScreen } from './screens/PodDetailScreen';
import { RestaurantsScreen } from './screens/RestaurantsScreen';
import { SplitBreakdownScreen } from './screens/SplitBreakdownScreen';

function AppRouter() {
  const { view } = usePods();

  switch (view) {
    case 'create':
      return <CreatePodScreen />;
    case 'pod-detail':
      return <PodDetailScreen />;
    case 'restaurants':
      return <RestaurantsScreen />;
    case 'menu':
      return <MenuCartScreen />;
    case 'split':
      return <SplitBreakdownScreen />;
    case 'my-pods':
      return <MyPodsScreen />;
    case 'insights':
      return <InsightsScreen />;
    case 'discover':
    default:
      return <DiscoverScreen />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <PodsProvider>
        <Layout>
          <AppRouter />
        </Layout>
      </PodsProvider>
    </ErrorBoundary>
  );
}
