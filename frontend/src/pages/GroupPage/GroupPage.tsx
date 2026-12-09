/* eslint-disable react/jsx-indent */
/* eslint-disable no-nested-ternary */
/* eslint-disable react/jsx-closing-bracket-location */
/* eslint-disable global-require */
import React, { useState, useEffect } from 'react';
import { Buffer } from 'buffer';
import {
  StyleSheet,
  View,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRoute } from '@react-navigation/native';
import Clipboard from '@react-native-clipboard/clipboard';
import Toast from 'react-native-toast-message';
import {
  GroupPageAddPostButton,
  GroupPageArchivesContainer,
  GroupPageCategoryContainer,
  GroupPageCategoryList,
  GroupPageContainer,
  GroupPageContent,
  GroupPageLessonsContainer,
  GroupPageListFixPost,
  GroupPagePinnedCardWrapper,
  GroupPagePostList,
  GroupPageTabs,
  GroupPageTabsContainer,
} from './GroupPageStyle';
import { GroupDataText } from '../GroupData/GroupDataStyle';
import PostCard from '../../components/PostCard/PostCard';
import CategoryButton from '../../components/CategoryButton/CategoryButton';
import LessonsCard from '../../components/LessonsCard/LessonsCard';
import api from '../../services/api';
import { storageHome } from '../Home/Home';
import EventCard from '../../components/EventCard/EventCard';
import GroupArchives from '../../components/GroupArchives/GroupArchives';
import DotsMenuIcon from '../../assets/dots-menu-icon.svg';
import AddPostIcon from '../../assets/add-post-icon.svg';
import BellIcon from '../../assets/notification-icon.svg';
import ScreenWithHeader from '../../components/ScreenWithHeader/ScreenWithHeader';
import { useAuth } from '../../context/auth/useAuth';
import ModalGroupOptions from '../../components/ModalGroupOptions/ModalGroupOptions';
import useFetch from '../../hooks/useFetch';
import ErrorState from '../../components/ErrorState/ErrorState';
import StaleDataBanner from '../../components/StaleDataBanner/StaleDataBanner';
import EmptyState from '../../components/EmptyState/EmptyState';
import NoAccessState from '../../components/NoAccess/NoAccessState';

function formatInviteExpiration(expiresAt?: string | null) {
  if (!expiresAt) return 'Sem convite ativo';

  const date = new Date(expiresAt);

  if (Number.isNaN(date.getTime())) return 'Sem convite ativo';

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `Expira em ${day}/${month}/${date.getFullYear()}`;
}

export default function GroupPage({ navigation }: any) {
  const route = useRoute();
  const { loggedId } = useAuth();
  const { groupId } = route.params as { groupId: string };
  const { groupName } = route.params as { groupName: string };
  const defaultAvatar = require('../../assets/user-profile.png');

  const [muralSelect, setMuralSelect] = useState(true);
  const [classesSelect, setClassesSelect] = useState(false);
  const [filesSelect, setFilesSelect] = useState(false);
  const [filterPosts, setFilterPosts] = useState('Geral');
  const [filterFiles, setFilterFiles] = useState('Fotos');

  const [extraPosts, setExtraPosts] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [aulasPage, setAulasPage] = useState(1);

  const [modalOptions, setModalOptions] = useState(false);

  const POSTS_PER_PAGE = 10;
  const CLASSES_PER_PAGE = 5;

  const fetchEnabled = !!loggedId && !!groupId;

  const postsQuery = useFetch<{ posts: any[]; hasMore: boolean }>(
    async () => {
      const response = await api.get(`/post/group/${groupId}`, {
        params: {
          page: 1,
          limit: POSTS_PER_PAGE,
        },
      });
      const { data: newPosts, meta } = response.data;
      return {
        posts: Array.isArray(newPosts) ? newPosts : [],
        hasMore: meta.page < meta.lastPage,
      };
    },
    [groupId, loggedId],
    { enabled: fetchEnabled },
  );

  const categoriesQuery = useFetch<any[]>(
    async () => {
      const response = await api.get(`/category/group/${groupId}`);
      const list = Array.isArray(response.data) ? response.data : [];
      return list.filter((category: any) => category.name !== 'Aulas');
    },
    [groupId, loggedId],
    { enabled: fetchEnabled },
  );

  const archivesQuery = useFetch<any[]>(
    async () => {
      try {
        const response = await api.get(`/archives/group/${groupId}`);
        return Array.isArray(response.data) ? response.data : [];
      } catch (error: any) {
        // Sem arquivos cadastrados a API responde 404: trata como lista vazia
        if (error?.response?.status === 404) {
          return [];
        }
        throw error;
      }
    },
    [groupId, loggedId],
    { enabled: fetchEnabled },
  );

  const roleQuery = useFetch<any>(
    async () => (await api.get(`/participant/group/${groupId}/me`)).data,
    [groupId, loggedId],
    { enabled: fetchEnabled },
  );

  const meUserQuery = useFetch<any>(
    () => api.get(`/user/${loggedId}`).then((res) => res.data),
    [loggedId],
    { enabled: !!loggedId },
  );

  // Em deep links (manamano://group/:id) o nome não vem junto: busca a projeção pública
  const groupInfoQuery = useFetch<any>(
    () => api.get(`/group/${groupId}`).then((res) => res.data),
    [groupId, loggedId],
    { enabled: !!groupId && !!loggedId && !groupName },
  );

  const categories = categoriesQuery.data ?? [];
  const archives = archivesQuery.data ?? [];
  const posts = [...(postsQuery.data?.posts ?? []), ...extraPosts];
  const isAdmin = meUserQuery.data?.sysRole === 'ADMIN';
  const roleStatus = (roleQuery.error as any)?.response?.status;
  const noAccess =
    meUserQuery.data !== undefined &&
    !isAdmin &&
    !roleQuery.loading &&
    roleStatus != null &&
    [403, 404].includes(roleStatus);
  const userRole = isAdmin ? 'INSTRUCTOR' : (roleQuery.data?.role ?? 'MEMBER');
  const displayName = groupName ?? groupInfoQuery.data?.name ?? 'Grupo';

  const inviteQuery = useFetch<{ code: string | null; expiresAt: string | null }>(
    async () => {
      const response = await api.get(`/group/${groupId}`);

      return {
        code: response.data.inviteCode ?? null,
        expiresAt: response.data.inviteExpiresAt ?? null,
      };
    },
    [groupId, loggedId, userRole],
    { enabled: fetchEnabled && userRole === 'INSTRUCTOR' },
  );

  const inviteCode = inviteQuery.data?.code ?? null;
  const inviteExpiresAt = inviteQuery.data?.expiresAt ?? null;
  const inviteExpirationLabel = formatInviteExpiration(inviteExpiresAt);

  // Paginação por páginas para Aulas (filtrado de posts)
  const classPosts = posts.filter((p: any) => p.type === 'CLASS');
  const totalAulasPages = Math.max(1, Math.ceil(classPosts.length / CLASSES_PER_PAGE));
  const paginatedClasses = classPosts.slice(
    (aulasPage - 1) * CLASSES_PER_PAGE,
    aulasPage * CLASSES_PER_PAGE,
  );

  // Recarga no focus volta com a página 1
  useEffect(() => {
    setPage(1);
    setExtraPosts([]);
    setHasMore(postsQuery.data?.hasMore ?? false);
  }, [postsQuery.data]);

  const loadMorePosts = async () => {
    if (loadingMore || !hasMore || !fetchEnabled) return;

    setLoadingMore(true);
    try {
      const response = await api.get(`/post/group/${groupId}`, {
        params: {
          page: page + 1,
          limit: POSTS_PER_PAGE,
        },
      });
      const { data: newPosts, meta } = response.data;
      setExtraPosts((prev) => [...prev, ...(Array.isArray(newPosts) ? newPosts : [])]);
      setPage(meta.page);
      setHasMore(meta.page < meta.lastPage);
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Erro',
        text2: 'Não foi possível carregar mais posts. Tente novamente mais tarde.',
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 200;

    const isCloseToBottom =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;

    if (isCloseToBottom && !loadingMore && hasMore) {
      loadMorePosts();
    }
  };

  const getUserProfileImage = async (userId: string) => {
    if (!loggedId) {
      return defaultAvatar;
    }

    try {
      const imageResponse = await api.get(`/user/${userId}/profile-picture`, {
        responseType: 'arraybuffer',
      });

      const imageStr = Buffer.from(imageResponse.data, 'binary').toString('base64');
      const imageUri = `data:image/jpeg;base64,${imageStr}`;
      return { uri: imageUri };
    } catch (error) {
      return defaultAvatar;
    }
  };

  const handleRefresh = () => {
    postsQuery.refresh();
    categoriesQuery.refresh();
    archivesQuery.refresh();
    roleQuery.refresh();
  };

  const fileCategory = [
    { categoryName: 'Fotos' },
    { categoryName: 'Links' },
    { categoryName: 'Documentos' },
  ];

  const getFileTypeFromMime = (mimeType: string) => {
    if (mimeType && mimeType.startsWith('image/')) return 'Fotos';
    if (
      // eslint-disable-next-line operator-linebreak
      mimeType &&
      (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text/'))
    )
      return 'Documentos';
    if (mimeType && (mimeType.includes('link') || mimeType.includes('url'))) return 'Links';
    return 'Documentos';
  };

  function formatRelativeDate(postDate: string): string {
    const currentDate = new Date();
    const postDateObj = new Date(postDate);
    const differenceInMilliseconds = currentDate.getTime() - postDateObj.getTime();
    const differenceInMinutes = Math.floor(differenceInMilliseconds / (1000 * 60));
    const differenceInHours = Math.floor(differenceInMinutes / 60);
    const differenceInDays = Math.floor(differenceInHours / 24);

    const hours = postDateObj.getHours();
    const minutes = postDateObj.getMinutes();
    const formattedTime = `${hours}:${minutes < 10 ? `0${minutes}` : minutes}`;

    if (differenceInMinutes < 60) {
      return `hoje, ${formattedTime}`;
    }
    if (differenceInHours < 24) {
      return `ontem, ${formattedTime}`;
    }
    if (differenceInDays < 3) {
      return `há ${differenceInDays} dia${differenceInDays !== 1 ? 's' : ''}`;
    }
    return postDateObj.toLocaleDateString('pt-BR');
  }

  const fixActions = async (id: string, isPinned: boolean) => {
    try {
      const url = isPinned ? `/post/unpin/${id}` : `/post/pin/${id}`;
      await api.patch(url);

      if (!isPinned) {
        await api.post('/notifications', {
          groupId,
          groupName: displayName,
          type: 'FIXED',
          body: '',
          idContent: id,
        });
      }

      postsQuery.refetch();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Erro ao fixar/desfixar post',
        text2: 'Não foi possível fixar/desfixar o post.',
      });
    }
  };

  function onPressPostAction(id: string) {
    storageHome.set('idPost', id);
    navigation.navigate('Post', { postId: id });
  }

  const handleNotification = () => {
    navigation.navigate('Notification');
  };

  const showInviteError = (error: any) => {
    const status = error?.response?.status;

    if (status === 403) {
      Toast.show({
        type: 'error',
        text1: 'Sem permissão',
        text2: 'Você não pode gerenciar convites deste grupo.',
      });
      return;
    }

    if (status === 429) {
      Toast.show({
        type: 'error',
        text1: 'Muitas tentativas',
        text2: 'Aguarde um momento e tente novamente.',
      });
      return;
    }

    Toast.show({
      type: 'error',
      text1: 'Erro',
      text2: 'Não foi possível atualizar o convite.',
    });
  };

  const handleCopyInviteCode = async () => {
    try {
      const res = await api.get(`/group/${groupId}`);
      const code = res.data.inviteCode ?? null;

      inviteQuery.mutate({
        code,
        expiresAt: res.data.inviteExpiresAt ?? null,
      });

      if (!code) {
        Toast.show({
          type: 'warning',
          text1: 'Sem convite ativo',
          text2: 'Gere um novo código para compartilhar.',
        });
        return;
      }

      Clipboard.setString(code);
      Toast.show({
        type: 'success',
        text1: 'Codigo Copiado!',
        visibilityTime: 1000,
      });
    } catch (error) {
      showInviteError(error);
    } finally {
      setModalOptions(false);
    }
  };

  const handleRegenerateInvite = () => {
    Alert.alert(
      'Gerar novo código',
      'O código atual será revogado imediatamente. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Gerar novo',
          onPress: async () => {
            try {
              const res = await api.post(`/group/${groupId}/invite/regenerate`);

              inviteQuery.mutate({
                code: res.data.code ?? null,
                expiresAt: res.data.expiresAt ?? null,
              });

              Toast.show({
                type: 'success',
                text1: 'Código regenerado!',
                text2: 'O código anterior não funciona mais.',
              });
            } catch (error) {
              showInviteError(error);
            }
          },
        },
      ],
    );
  };

  const handleRevokeInvite = () => {
    Alert.alert(
      'Revogar código',
      'O código atual deixará de funcionar imediatamente. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Revogar',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/group/${groupId}/invite`);

              inviteQuery.mutate({ code: null, expiresAt: null });

              Toast.show({
                type: 'success',
                text1: 'Código revogado!',
                text2: 'Nenhum convite está ativo agora.',
              });
            } catch (error) {
              showInviteError(error);
            }
          },
        },
      ],
    );
  };

  if (noAccess) {
    return (
      <ScreenWithHeader
        headerProps={{
          font: 'inter-bold',
          text: displayName,
        }}>
        <NoAccessState
          text="Você não faz parte deste grupo"
          onEnterCode={() => navigation.navigate('EntrarGrupo')}
          testID="group-page-no-access"
        />
      </ScreenWithHeader>
    );
  }

  if (!!postsQuery.error && postsQuery.data === undefined) {
    return (
      <ScreenWithHeader
        headerProps={{
          font: 'inter-bold',
          text: displayName,
          menu: true,
        }}>
        <ErrorState
          text="Não foi possível carregar o conteúdo do grupo."
          onRetry={postsQuery.refetch}
        />
      </ScreenWithHeader>
    );
  }

  return (
    <ScreenWithHeader
      headerProps={{
        font: 'inter-bold',
        text: displayName,
        icon: userRole === 'INSTRUCTOR' ? <DotsMenuIcon /> : <BellIcon />,
        onPress:
          userRole === 'INSTRUCTOR' ? () => setModalOptions(!modalOptions) : handleNotification,
        onPressTitle: () => navigation.navigate('GroupData', { groupId }),
        menu: true,
      }}>
      {modalOptions && userRole === 'INSTRUCTOR' ? (
        <ModalGroupOptions
          onNotification={handleNotification}
          onCopyInviteCode={handleCopyInviteCode}
          onRegenerateInvite={handleRegenerateInvite}
          onRevokeInvite={handleRevokeInvite}
          inviteCode={inviteCode}
          inviteExpirationLabel={inviteExpirationLabel}
          inviteHasError={!!inviteQuery.error}
        />
      ) : (
        ''
      )}
      <GroupPageContainer>
        <GroupPageTabs style={style.line}>
          <GroupPageTabsContainer
            onPress={() => {
              setClassesSelect(false);
              setMuralSelect(true);
              setFilesSelect(false);
            }}
            style={muralSelect ? style.selectStyleTab : {}}>
            <GroupDataText
              font="inter-bold"
              size="18px"
              color={muralSelect ? '#EF4036' : '#8F8F8F'}>
              Mural
            </GroupDataText>
          </GroupPageTabsContainer>
          <GroupPageTabsContainer
            onPress={() => {
              setClassesSelect(true);
              setMuralSelect(false);
              setFilesSelect(false);
              setAulasPage(1);
            }}
            style={classesSelect ? style.selectStyleTab : {}}>
            <GroupDataText
              font="inter-bold"
              size="18px"
              color={classesSelect ? '#EF4036' : '#8F8F8F'}>
              Aulas
            </GroupDataText>
          </GroupPageTabsContainer>
          <GroupPageTabsContainer
            onPress={() => {
              setClassesSelect(false);
              setMuralSelect(false);
              setFilesSelect(true);
            }}
            style={filesSelect ? style.selectStyleTab : {}}>
            <GroupDataText
              font="inter-bold"
              size="18px"
              color={filesSelect ? '#EF4036' : '#8F8F8F'}>
              Arquivos
            </GroupDataText>
          </GroupPageTabsContainer>
        </GroupPageTabs>
        <GroupPageContent>
          {(postsQuery.stale ||
            categoriesQuery.stale ||
            archivesQuery.stale ||
            roleQuery.stale) && (
            <StaleDataBanner
              refreshing={
                postsQuery.refreshing ||
                categoriesQuery.refreshing ||
                archivesQuery.refreshing ||
                roleQuery.refreshing
              }
              onRefresh={() => {
                postsQuery.refresh();
                categoriesQuery.refresh();
                archivesQuery.refresh();
                roleQuery.refresh();
              }}
            />
          )}
          {muralSelect ? (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 120 }}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              refreshControl={
                <RefreshControl
                  refreshing={postsQuery.refreshing}
                  onRefresh={handleRefresh}
                  colors={['#EF4036']}
                />
              }>
              {postsQuery.loading && postsQuery.data === undefined && (
                <View style={style.loadingContainer}>
                  <ActivityIndicator size="large" color="#EF4036" />
                  <GroupDataText
                    color="#8F8F8F"
                    size="12px"
                    font="inter-regular"
                    style={{ marginTop: 8, textAlign: 'center' }}>
                    Carregando publicações...
                  </GroupDataText>
                </View>
              )}

              {!!postsQuery.error && postsQuery.data === undefined && (
                <ErrorState
                  inline
                  text="Não foi possível carregar as publicações."
                  onRetry={postsQuery.refetch}
                />
              )}

              <GroupPageListFixPost>
                {posts.length > 0 ? (
                  posts
                    .filter((item: any) => item.isPinned)
                    .slice()
                    .reverse()
                    .map((item: any) => {
                      if (item.type === 'NORMAL') {
                        return (
                          <GroupPagePinnedCardWrapper key={item.id}>
                            <PostCard
                              userId={item.userId}
                              nameUser={item.nameUser}
                              getUserProfileImage={getUserProfileImage}
                              postContent={item.input}
                              numComments={item.numComments}
                              date={formatRelativeDate(item.createdAt)}
                              onPressFix={() => fixActions(item.id, item.isPinned)}
                              onPressPost={() => onPressPostAction(item.id)}
                              dotsMenu
                              fix
                              postId={item.id}
                            />
                          </GroupPagePinnedCardWrapper>
                        );
                      }
                      return null;
                    })
                ) : (
                  <View />
                )}
              </GroupPageListFixPost>
              <GroupPageCategoryContainer>
                <GroupDataText color="#4E4E4E" font="inter-semiBold" size="18px">
                  Categorias
                </GroupDataText>
                <GroupPageCategoryList>
                  {categories?.length > 0 ? (
                    categories.map((item: any) => (
                      <CategoryButton
                        key={item.id || item.name}
                        categoryName={item.name}
                        onPress={() => {
                          setFilterPosts(item.name);
                        }}
                        filter={filterPosts}
                      />
                    ))
                  ) : (
                    <View />
                  )}
                </GroupPageCategoryList>
              </GroupPageCategoryContainer>
              <GroupPagePostList>
                {posts?.length > 0 ? (
                  posts?.map((item: any) => {
                    if (filterPosts === item.categoryName && item.type === 'NORMAL') {
                      return (
                        <PostCard
                          key={item.id}
                          nameUser={item.nameUser}
                          userId={item.userId}
                          getUserProfileImage={getUserProfileImage}
                          postContent={item.input}
                          numComments={item.numComments}
                          date={formatRelativeDate(item.createdAt)}
                          onPressFix={() => fixActions(item.id, item.isPinned)}
                          onPressPost={() => onPressPostAction(item.id)}
                          dotsMenu
                          postId={item.id}
                        />
                      );
                    }
                    if (filterPosts === item.categoryName && item.type === 'EVENT') {
                      return (
                        <EventCard
                          key={item.id}
                          date={formatRelativeDate(item.createdAt)}
                          title={item.title}
                          description={item.input}
                        />
                      );
                    }
                    return null;
                  })
                ) : (
                  <EmptyState inline text="Não há publicações neste mural." />
                )}
              </GroupPagePostList>

              {loadingMore && (
                <View style={style.loadingContainer}>
                  <ActivityIndicator size="large" color="#EF4036" />
                  <GroupDataText
                    color="#8F8F8F"
                    size="12px"
                    font="inter-regular"
                    style={{ marginTop: 8, textAlign: 'center' }}>
                    Carregando mais posts...
                  </GroupDataText>
                </View>
              )}

              {!hasMore && posts.length > 0 && (
                <View style={style.endMessage}>
                  <GroupDataText color="#8F8F8F" size="14px" font="inter-regular">
                    Não há mais publicações
                  </GroupDataText>
                </View>
              )}
            </ScrollView>
          ) : classesSelect ? (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }}>
              <GroupPageLessonsContainer style={{ paddingBottom: 0 }}>
                {paginatedClasses.length > 0 ? (
                  paginatedClasses.map((item: any) => (
                    <LessonsCard
                      id={item.id}
                      key={item.id}
                      date={item.schedule}
                      title={item.title}
                      urlLive={item.urlLive}
                      urlVOD={item.urlRecorded}
                      isInstructor={userRole === 'INSTRUCTOR'}
                      onDeleteSuccess={() => postsQuery.refetch()}
                    />
                  ))
                ) : (
                  <View style={{ padding: 20, alignItems: 'center' }}>
                    <GroupDataText color="#8F8F8F" size="14px" font="inter-regular">
                      {classPosts.length === 0
                        ? 'Nenhuma aula encontrada'
                        : 'Nenhuma aula nesta página'}
                    </GroupDataText>
                  </View>
                )}
              </GroupPageLessonsContainer>
              {classPosts.length > CLASSES_PER_PAGE && (
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 8,
                    paddingVertical: 20,
                    flexWrap: 'wrap',
                  }}>
                  <TouchableOpacity
                    disabled={aulasPage <= 1}
                    onPress={() => setAulasPage((p) => Math.max(1, p - 1))}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor: aulasPage <= 1 ? '#E0E0E0' : '#EF4036',
                    }}>
                    <GroupDataText
                      color={aulasPage <= 1 ? '#8F8F8F' : '#fff'}
                      size="14px"
                      font="inter-bold">
                      Anterior
                    </GroupDataText>
                  </TouchableOpacity>
                  {Array.from({ length: totalAulasPages }, (_, i) => i + 1).map((pageNum) => (
                    <TouchableOpacity
                      key={pageNum}
                      onPress={() => setAulasPage(pageNum)}
                      style={{
                        minWidth: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: pageNum === aulasPage ? '#170e49' : '#F2F6FA',
                        justifyContent: 'center',
                        alignItems: 'center',
                        borderWidth: pageNum === aulasPage ? 0 : 1,
                        borderColor: '#D9D9D9',
                      }}>
                      <GroupDataText
                        color={pageNum === aulasPage ? '#fff' : '#3F3D3D'}
                        size="14px"
                        font="inter-bold">
                        {String(pageNum)}
                      </GroupDataText>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    disabled={aulasPage >= totalAulasPages}
                    onPress={() => setAulasPage((p) => Math.min(totalAulasPages, p + 1))}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor: aulasPage >= totalAulasPages ? '#E0E0E0' : '#EF4036',
                    }}>
                    <GroupDataText
                      color={aulasPage >= totalAulasPages ? '#8F8F8F' : '#fff'}
                      size="14px"
                      font="inter-bold">
                      Próxima
                    </GroupDataText>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          ) : (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
              <GroupPageLessonsContainer style={{ justifyContent: 'center', flexDirection: 'row' }}>
                {fileCategory?.length > 0 ? (
                  fileCategory?.map((item: any) => (
                    <CategoryButton
                      key={item.categoryName}
                      categoryName={item.categoryName}
                      onPress={() => {
                        setFilterFiles(item.categoryName);
                      }}
                      filter={filterFiles}
                    />
                  ))
                ) : (
                  <View />
                )}
              </GroupPageLessonsContainer>
              {archivesQuery.loading ? (
                <ActivityIndicator
                  size="large"
                  color="#EF4036"
                  style={{ marginTop: 20, alignSelf: 'center' }}
                />
              ) : !!archivesQuery.error && archivesQuery.data === undefined ? (
                <ErrorState
                  inline
                  text="Não foi possível carregar os arquivos."
                  onRetry={archivesQuery.refetch}
                />
              ) : archives.length === 0 ? (
                <EmptyState inline text="Nenhum arquivo disponível." />
              ) : (
                <GroupPageArchivesContainer>
                  {archives.map((item: any) => {
                    const fileType = getFileTypeFromMime(item.mimeType);
                    if (filterFiles === fileType) {
                      return (
                        <GroupArchives
                          key={item.id}
                          archive={{
                            id: item.id,
                            name: item.name || 'Arquivo',
                            uri: item.contentBase64,
                            mimeType: item.mimeType || 'application/octet-stream',
                          }}
                        />
                      );
                    }
                    return null;
                  })}
                </GroupPageArchivesContainer>
              )}
            </ScrollView>
          )}
        </GroupPageContent>
        {(muralSelect || (classesSelect && userRole === 'INSTRUCTOR')) && (
          <GroupPageAddPostButton>
            <TouchableOpacity
              onPress={() => {
                if (classesSelect) {
                  navigation.navigate('NewLesson', { groupId });
                } else {
                  navigation.navigate('NewPost', { groupId });
                }
              }}
              style={{
                width: 70,
                height: 70,
                borderRadius: 35,
                justifyContent: 'center',
                alignItems: 'center',
              }}>
              <LinearGradient
                colors={['#1c1049', '#363061']}
                style={{
                  width: 70,
                  height: 70,
                  borderRadius: 35,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}>
                <AddPostIcon />
              </LinearGradient>
            </TouchableOpacity>
          </GroupPageAddPostButton>
        )}
      </GroupPageContainer>
    </ScreenWithHeader>
  );
}

const style = StyleSheet.create({
  selectStyleTab: {
    borderBottomColor: '#EF4036',
    borderBottomWidth: 2.5,
  },
  line: {
    borderBottomColor: '#D9D9D9',
    borderBottomWidth: 1,
  },
  imageSize: {
    width: Dimensions.get('window').width / 2,
    height: Dimensions.get('window').width / 2,
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  endMessage: {
    padding: 20,
    alignItems: 'center',
  },
});
