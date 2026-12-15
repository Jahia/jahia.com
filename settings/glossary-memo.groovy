import org.osgi.framework.*
import org.jahia.services.content.*
import org.jahia.services.SpringContextSingleton
import org.jahia.api.templates.JahiaTemplateManagerService
import javax.jcr.observation.*

/** Module-owned, bounded guest LIVE metadata. Never retains sessions or JCR nodes. */
class GlossaryMemo implements java.util.function.Function<String,Object>, SynchronousBundleListener, AutoCloseable {
  final Bundle bundle
  final Map entries=new LinkedHashMap()
  final List listeners=[]
  final def epoch=new java.util.concurrent.atomic.AtomicLong()
  final def registry=SpringContextSingleton.instance.context.getBeansOfType(JahiaTemplateManagerService).values().first().templatePackageRegistry
  long characters=0
  static final long TTL=300000000000L
  volatile boolean closed=false
  def registration
  GlossaryMemo(Bundle owner){bundle=owner}
  static void install(Bundle bundle){
    synchronized(bundle){
      String filter='(&(jahiacom.glossary.memo=v1)(jahiacom.glossary.owner='+bundle.bundleId+'))'
      if(bundle.bundleContext.getServiceReferences('java.util.function.Function',filter)?.length)return
      def memo=new GlossaryMemo(bundle)
      try{
        bundle.bundleContext.addBundleListener(memo)
        ['live','default'].each { workspace ->
          def listener=new GlossaryMemoInvalidator(memo)
          listener.workspace=workspace;listener.availableDuringPublish=true
          memo.listeners.add(listener);memo.registry.handleJCREventListener(listener,true)
        }
        def properties=new Hashtable()
        properties.put('jahiacom.glossary.memo','v1')
        properties.put('jahiacom.glossary.owner',bundle.bundleId.toString())
        memo.registration=bundle.bundleContext.registerService('java.util.function.Function',memo,properties)
      }catch(Exception failure){memo.close();throw failure}
    }
  }
  Object apply(String key){key=='epoch'?epoch.get().toString():null}
  synchronized Object read(String key){
    if(closed)return null
    def entry=entries.get(key)
    if(entry==null)return null
    if(System.nanoTime()-entry.time>TTL){entries.remove(key);characters-=entry.size;return null}
    return entry.value
  }
  synchronized void write(String key,long generation,Object value,List paths=[]){
    if(closed||epoch.get()!=generation||entries.containsKey(key))return
    int size=key.length()+groovy.json.JsonOutput.toJson(value).length()
    if(entries.size()>=2048||characters+size>2000000)return
    entries.put(key,[value:value,paths:paths,size:size,time:System.nanoTime()]);characters+=size
  }
  String termCatalogMemo(String key,long generation,String value){
    if(closed||epoch.get()!=generation)return null
    def context=new groovy.json.JsonSlurper().parseText(key)
    String sitePath=context[0],language=context[1],folder=context[2]
    if(!sitePath.startsWith('/sites/')||!folder.startsWith(sitePath+'/')||!language.matches('[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*'))throw new IllegalArgumentException('Unsupported context')
    if(value!=null){write('terms|'+key,generation,value,[folder]);return null}
    def cached=read('terms|'+key)
    if(cached==null)return null
    def data=new groovy.json.JsonSlurper().parseText(cached)
    boolean readable=JCRTemplate.instance.doExecute('guest',null,'live',Locale.forLanguageTag(language),{ JCRSessionWrapper session ->
      data.paths.every{ path -> try{return session.getNode(path).hasPermission('jcr:read')}catch(Exception ignored){return false} }
    } as JCRCallback)
    return readable&&epoch.get()==generation?cached:null
  }
  synchronized void invalidate(){epoch.incrementAndGet();entries.clear();characters=0}
  /** Keep unrelated cached records; cancel in-flight writes for every observed change. */
  synchronized void invalidatePaths(List changed){
    if(!changed)return
    // Identities, ACLs and unknown/global paths can affect access in every site.
    if(changed.any{ !it.startsWith('/sites/')||it==~ /.*\/(j:acl|j:ace[^\/]*|rep:policy)(\/.*)?/ }){invalidate();return}
    epoch.incrementAndGet()
    def affected={ dependencies -> dependencies.any{ dependency -> changed.any{ path ->
      path==dependency||path.startsWith(dependency+'/')||dependency.startsWith(path+'/')
    } } }
    def iterator=entries.entrySet().iterator()
    while(iterator.hasNext()){
      def entry=iterator.next().value
      if(affected(entry.paths)){characters-=entry.size;iterator.remove()}
    }
  }
  void bundleChanged(BundleEvent event){
    if(event.bundle.bundleId==bundle.bundleId&&event.type in [BundleEvent.STOPPING,BundleEvent.UPDATED,BundleEvent.UNINSTALLED])close()
  }
  synchronized void close(){
    if(closed)return
    closed=true;invalidate()
    listeners.each{registry.handleJCREventListener(it,false)};listeners.clear()
    try{bundle.bundleContext?.removeBundleListener(this)}catch(Exception ignored){}
    try{registration?.unregister()}catch(Exception ignored){}
  }
}
class GlossaryMemoInvalidator extends DefaultEventListener {
  final GlossaryMemo owner
  GlossaryMemoInvalidator(GlossaryMemo memo){owner=memo}
  int getEventTypes(){Event.NODE_ADDED|Event.NODE_REMOVED|Event.NODE_MOVED|Event.PROPERTY_ADDED|Event.PROPERTY_CHANGED|Event.PROPERTY_REMOVED}
  String getPath(){null}
  boolean isDeep(){true}
  void onEvent(EventIterator events){
    def paths=[]
    try{
      while(events.hasNext()){
        def event=events.nextEvent();paths.add(event.path)
        if(event.type in [Event.PROPERTY_ADDED,Event.PROPERTY_CHANGED,Event.PROPERTY_REMOVED])
          paths.add(event.path.substring(0,event.path.lastIndexOf('/')))
        // A move also invalidates values depending on the former location.
        if(event.type==Event.NODE_MOVED){
          def source=event.info?.get('srcAbsPath')
          paths.add(source?:'/')
        }
      }
    }catch(Exception ignored){owner.invalidate();return}
    owner.invalidatePaths(paths)
  }
}
