import { createHashRouter } from 'react-router-dom';
import ErrorPage from './ErrorPage';
import { RootLayout } from './RootLayout';
import { HomeScreen } from '@/features/home/HomeScreen';
import { ManholeListScreen } from '@/features/manholes/ManholeListScreen';
import { ManholeDetailScreen } from '@/features/manholes/ManholeDetailScreen';
import { ManholeCollectedScreen } from '@/features/manholes/ManholeCollectedScreen';
import { CollectionScreen } from '@/features/collection/CollectionScreen';
import { StampsOverviewScreen } from '@/features/stamps/StampsOverviewScreen';
import { MultiStampListScreen } from '@/features/stamps/MultiStampListScreen';
import { SingleStampListScreen } from '@/features/stamps/SingleStampListScreen';
import { StampDetailMultiScreen } from '@/features/stamps/StampDetailMultiScreen';
import { SingleStampDetailScreen } from '@/features/stamps/SingleStampDetailScreen';
import { StampCompletedScreen } from '@/features/stamps/StampCompletedScreen';
import { NearbyPickerScreen } from '@/features/scan/NearbyPickerScreen';
import { ScanScreen } from '@/features/scan/ScanScreen';
import { PhotoReviewScreen } from '@/features/scan/PhotoReviewScreen';
import { ColorChooserScreen } from '@/features/scan/ColorChooserScreen';
import { MapScreen } from '@/features/map/MapScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { TipsScreen } from './placeholderScreens';

export const router = createHashRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'collection', element: <CollectionScreen /> },
      { path: 'manholes', element: <ManholeListScreen /> },
      { path: 'manholes/:id', element: <ManholeDetailScreen /> },
      { path: 'manholes/:id/collected', element: <ManholeCollectedScreen /> },
      { path: 'stamps', element: <StampsOverviewScreen /> },
      { path: 'stamps/multi', element: <MultiStampListScreen /> },
      { path: 'stamps/single', element: <SingleStampListScreen /> },
      { path: 'stamps/multi/:id', element: <StampDetailMultiScreen /> },
      { path: 'stamps/single/:id', element: <SingleStampDetailScreen /> },
      { path: 'stamps/:id/completed', element: <StampCompletedScreen /> },
      { path: 'scan', element: <NearbyPickerScreen /> },
      { path: 'scan/stamp/:id/color', element: <ColorChooserScreen /> },
      { path: 'scan/manhole/:id', element: <ScanScreen /> },
      { path: 'scan/stamp/:id', element: <ScanScreen /> },
      { path: 'scan/stamp/:id/:color', element: <ScanScreen /> },
      { path: 'scan/review', element: <PhotoReviewScreen /> },
      { path: 'map', element: <MapScreen /> },
      { path: 'profile', element: <ProfileScreen /> },
      { path: 'tips/:tip', element: <TipsScreen /> },
    ],
  },
]);
