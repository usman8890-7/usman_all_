import { api } from './api';

export interface CrawlerDto {
  id: string;
  name: string;
  root_url: string;
  depth_limit: number;
  page_limit: number;
  schedule: string | null;
  status: string;
  last_run: string | null;
  next_run: string | null;
  created_at: string;
  updated_at: string;
}

export interface SyncJobDto {
  id: string;
  crawler_id: string | null;
  connector_id: string | null;
  status: string;
  pages_crawled: number;
  pages_added: number;
  pages_updated: number;
  pages_deleted: number;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

export class CrawlerService {
  static async getCrawlers(): Promise<CrawlerDto[]> {
    const resp = await api.get('/crawlers/');
    return resp.data;
  }

  static async createCrawler(
    name: string,
    rootUrl: string,
    depthLimit: number = 3,
    pageLimit: number = 100,
    schedule: string | null = null
  ): Promise<CrawlerDto> {
    const resp = await api.post('/crawlers/', {
      name,
      root_url: rootUrl,
      depth_limit: depthLimit,
      page_limit: pageLimit,
      schedule
    });
    return resp.data;
  }

  static async deleteCrawler(id: string): Promise<void> {
    await api.delete(`/crawlers/${id}`);
  }

  static async triggerSync(id: string): Promise<void> {
    await api.post(`/crawlers/${id}/sync`);
  }

  static async getSyncJobs(): Promise<SyncJobDto[]> {
    const resp = await api.get('/jobs/');
    return resp.data;
  }
}
