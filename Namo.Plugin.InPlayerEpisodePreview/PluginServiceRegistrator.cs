using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Namo.Plugin.InPlayerEpisodePreview.Helpers;
using Namo.Plugin.InPlayerEpisodePreview.Services;

namespace Namo.Plugin.InPlayerEpisodePreview;

public class PluginServiceRegistrator : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddTransient<IStartupFilter, IndexHtmlStartupFilter>();
        serviceCollection.AddSingleton<FolderPreviewService>();
    }
}
